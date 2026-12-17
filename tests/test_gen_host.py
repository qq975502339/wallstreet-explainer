"""Run python -m unittest discover -s tests. No network or generation credits needed."""
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import wave

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import gen_host as g
import vidu_avatar as v


class HostTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.film = Path(tmp.name)
        self.image = self.film / 'portrait.png'
        self.image.write_bytes(b'portrait fixture')
        (self.film / 'out').mkdir()
        self.shots = self.film / 'out/host_shots.json'
        self.shots.write_text(json.dumps({'shots': [
            dict(id='a', t0=1, t1=17.25, host='room'),
            dict(id='b', t0=18, t1=20, host=True)]}))
        (self.film / 'timeline.json').write_text(json.dumps(dict(
            fps=2, duration=20, beats=[dict(wav='voice.wav', start=0, end=20, text='为什么会这样？')])))
        self.enterContext(patch.dict(os.environ, {'VIDU_API_KEY': 'TEST_KEY', 'VIDU_DIRECT': '0',
                          'VIDU_BASE_URL': 'https://api.vidu.cn', 'VIDU_RESOLUTION': '720p',
                          'AUTODL_API_KEY': 'OTHER', 'AUTODL_IMAGE_URL': 'https://unused.invalid'}))
        self.http = self.enterContext(patch('urllib.request.urlopen', side_effect=AssertionError('unexpected HTTP')))

    def invoke(self, *args):
        with patch.object(sys, 'argv', ['gen_host', str(self.film), '--image', str(self.image), *args]):
            g.main()

    def test_boundaries(self):
        self.invoke('--dry-run')
        self.shots.write_text('[{"t0":0,"t1":15}]')
        self.invoke('--dry-run')
        with self.assertRaisesRegex(SystemExit, '<15'):
            self.invoke('--provider', 'minimax', '--dry-run')
        self.shots.write_text('[{"t0":0,"t1":14.99}]')
        self.invoke('--provider', 'minimax', '--dry-run')
        self.invoke('--dry-run', '--prompt', 'Smile')
        with self.assertRaisesRegex(SystemExit, 'prompt'):
            self.invoke('--dry-run', '--auto-motion', '--prompt', 'Smile')
        self.http.assert_not_called()

    def test_minimax_and_long_vidu(self):
        self.shots.write_text('[{"t0":0,"t1":10,"prompt":"Nod."}]')
        with patch.object(g, 'request_json', return_value=({'task_id':'123'}, '')) as old, \
             patch.object(g, 'poll_result', return_value='https://test/clip.mp4'), \
             patch.object(g, 'build_voice_track'), patch.object(g, 'slice_audio'), \
             patch.object(g, 'media_value', return_value='fixture'), \
             patch.object(g, 'sha256', return_value='hash'), \
             patch.object(g, 'download', side_effect=RuntimeError('stop')):
            with self.assertRaisesRegex(SystemExit, 'stop'):
                self.invoke('--provider','minimax')
            body = old.call_args.args[1]
            self.assertEqual(body['prompt'], 'Nod.')
            self.assertEqual(body['duration'], 10)
            self.assertEqual(body['ref_audio_0'], 'fixture')
        self.shots.write_text('[{"t0":0,"t1":700}]')
        (self.film / 'timeline.json').write_text('{"duration":700}')
        self.invoke('--dry-run')
        self.http.assert_not_called()

    def test_expression_follows_words_and_cuts(self):
        lines = ['你有没有想过一个问题？', '美联储已经降息了', '为什么你的房贷', '反而越来越贵了？']
        beats = [dict(start=i*3, end=i*3+2.9, text=line) for i, line in enumerate(lines)]
        shot = dict(t0=0, t1=12, dur=12, host='room')
        plan = g.host_motion.plan
        actions = plan(shot, beats, 0)
        self.assertEqual([a['time_range'] for a in actions], [[0,3], [3,6], [6,9], [9,12]])
        for action, keyword in zip(actions, ['好奇','下降','疑问','转折']):
            self.assertIn(keyword, action['text'])
        beat = dict(start=0, end=8, text='上涨，降息', chars=[['上',1],['涨',2],['降',5],['息',6]])
        actual = plan(dict(t0=4, t1=8, dur=4, host='pip'), [beat], 0)[0]['text']
        self.assertIn('下降', actual)
        self.assertIn('小窗', actual)
        self.assertNotIn('上升', actual)
        self.assertEqual(plan(shot, beats, 0, [{'time_range':[3,7],'prompt':'点头'}]),
                         [{'time_range':[3,7],'text':'点头'}])
        with self.assertRaisesRegex(ValueError, '重叠'):
            plan(shot, beats, 0, [{'time_range':[0,4],'prompt':'点头'}, {'time_range':[3,5],'prompt':'收手'}])

    def test_request(self):
        self.http.side_effect = [io.BytesIO(b'{"task_id":"0123","state":"created","model":"vidu-s3"}'),
                                 io.BytesIO(b'{"state":"queueing"}'),
                                 io.BytesIO(b'{"state":"processing"}'),
                                 io.BytesIO(b'{"state":"success","creations":[{"url":"https://cdn.test/signed"}]}')]
        actions = [{'time_range': [0, 4], 'text': '轻轻抬眉'}]
        task = v.submit('portrait', 'speech', '1080p', actions)
        req = self.http.call_args.args[0]
        self.assertEqual(req.get_header('Authorization'), 'Token TEST_KEY')
        self.assertEqual(req.full_url, 'https://api.vidu.cn/ent/s_avatar/offline')
        body = json.loads(req.data)
        self.assertEqual(json.loads(body.pop('timeline')), {'actions': actions})
        self.assertEqual(body, dict(model='vidu-s3', image='portrait', audio='speech', resolution='1080p'))
        with patch('time.sleep') as sleep:
            self.assertEqual(v.poll(task, 100, 0), 'https://cdn.test/signed')
            self.assertGreaterEqual(sleep.call_args_list[0].args[0], 2)
        query = self.http.call_args.args[0]
        self.assertEqual(query.full_url, 'https://api.vidu.cn/ent/v2/tasks/0123/creations')
        self.assertEqual(query.get_method(), 'GET')

    def test_failed_and_invalid_responses(self):
        self.http.side_effect = [io.BytesIO(b'{"state":"failed","err_code":"CreditInsufficient"}'),
                                 io.BytesIO(b'{"state":"success","creations":[]}'),
                                 io.BytesIO(b'{"state":"created","task_id":"123","model":"vidu-s2"}')]
        with self.assertRaisesRegex(RuntimeError, 'CreditInsufficient'):
            v.poll('123', 10, 2)
        with self.assertRaisesRegex(RuntimeError, '地址'):
            v.poll('123', 10, 2)
        with self.assertRaisesRegex(RuntimeError, 'vidu-s3'):
            v.submit('portrait', 'speech', '720p', [])

    def test_local_prompt(self):
        segments = [{'time_range': [0, 3], 'prompt': 'Smile.'}, {'time_range': [3, 6.5], 'prompt': 'Nod.'}]
        self.shots.write_text(json.dumps([dict(t0=0, t1=6.3, prompt=segments)]))
        self.invoke('--vidu-local', 'repo', '--dry-run')
        with patch('subprocess.run') as call:
            v.run_cli(self.film, 'mini', self.image, 'speech.wav', segments, 6.3, self.film / 'output.mp4')
        argv = call.call_args.args[0]
        self.assertEqual(argv[argv.index('--duration') + 1], '6.5')
        self.assertEqual(json.loads((self.film / 'prompt.json').read_text('utf8')), segments)
        segments[1]['time_range'][0] = 2
        with self.assertRaises(ValueError):
            v.cli_prompt(segments, 6.3)

    @unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg required')
    def test_resume_slice_cache_and_frames(self):
        with wave.open(str(self.film / 'voice.wav'), 'wb') as wav:
            wav.setparams((1, 2, 8000, 0, 'NONE', ''))
            wav.writeframes(bytes(20 * 8000 * 2))
        video = self.film / 'fixture.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'color=s=64x36:r=4:d=16.25',
                        '-c:v', 'mpeg4', str(video)], check=True)
        cache = self.film / 'host_gen/vidu-s3'
        with patch.object(v, 'submit', side_effect=['A', 'B']) as submit, \
             patch.object(v, 'poll', side_effect=[TimeoutError('timeout'), 'A', 'B']) as poll, \
             patch.object(g, 'download', side_effect=lambda url, path, **kw: shutil.copyfile(video, path)):
            with self.assertRaisesRegex(SystemExit, 'timeout'):
                self.invoke()
            self.assertTrue((cache / 'a/task.json').exists())
            self.invoke()
            self.invoke()
            self.assertEqual(submit.call_count, 2)
            self.assertRegex(submit.call_args_list[0].args[3][0]['text'], '好奇')
            self.assertEqual(submit.call_args_list[0].args[3][-1]['time_range'][1], 16)
            self.assertEqual([c.args[0] for c in poll.call_args_list], ['A', 'A', 'B'])
            self.assertTrue(submit.call_args.args[0].startswith('data:image/png;base64,'))
            self.assertTrue(submit.call_args.args[1].startswith('data:audio/wav;base64,'))
            (self.film / 'voice.wav').unlink()
            self.invoke('--offline')
        self.assertAlmostEqual(g.ff_dur(cache / 'a/audio.wav'), 16.25, places=2)
        self.assertAlmostEqual(g.ff_dur(cache / 'b/audio.wav'), 2, places=2)
        self.assertFalse((cache / 'a/task.json').exists())
        clips = self.film / 'assets/clips'
        self.assertEqual(json.loads((clips / 'counts.json').read_text())['host'], 40)
        self.assertEqual(len(list((clips / 'host').glob('*.jpg'))), 40)
        self.assertEqual(json.loads((clips / 'host/meta.json').read_text())['workflow'], 'vidu-s3')
        for path in cache.rglob('*.json'):
            self.assertNotRegex(path.read_text(), 'TEST_KEY|base64')
        self.http.assert_not_called()
