"""Run python -m unittest discover -s tests. No network or generation credits needed."""
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from types import SimpleNamespace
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

    def test_failed_vidu_retries_only_failed_shot(self):
        args = SimpleNamespace(redo=False, vidu_local=None, timeout=5, poll=1)
        meta = {'resolution':'720p', 'actions':[]}
        def run(sid):
            folder = self.film / sid
            folder.mkdir(exist_ok=True)
            return g.vidu_clip(dict(id=sid, dur=4), folder, self.image, None, meta, args)
        success = {'state':'success','creations':[{'url':'https://example.invalid'}]}
        with patch.object(g,'data_uri',return_value='mock'), patch.object(g,'validate_video'), \
             patch.object(g,'download',side_effect=lambda url,path,**kw:path.write_bytes(b'clip')), \
             patch.object(v,'submit',side_effect=['one','bad','retry']) as submit, \
             patch.object(v,'request',side_effect=[success,{'state':'failed'},success]):
            run('one')
            with self.assertRaises(v.TaskFailed):
                run('two')
            self.assertFalse((self.film / 'two/task.json').exists())
            run('one')
            run('two')
            self.assertEqual(submit.call_count,3)

    @unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg required')
    def test_short_vidu_result_does_not_loop(self):
        for seconds in (1,4):
            subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i',f'color=s=64x64:r=30:d={seconds}',
                            '-c:v','mpeg4',str(self.film/f'{seconds}.mp4')],check=True)
        args = SimpleNamespace(redo=False,vidu_local=None,timeout=3,poll=1)
        def run():
            return g.vidu_clip(dict(id='shot01',dur=4),self.film,self.image,None,
                               dict(resolution='720p',actions=[]),args)
        with patch.object(g,'data_uri',return_value='fixture'), \
             patch.object(v,'submit',side_effect=['short','fresh']) as submit, \
             patch.object(v,'poll',side_effect=[1,4]) as poll, \
             patch.object(g,'download',side_effect=lambda n,p,**kw:shutil.copyfile(self.film/f'{n}.mp4',p)):
            with self.assertRaisesRegex(g.ShortVideo,'单独重试'):
                run()
            self.assertFalse((self.film/'task.json').exists())
            self.assertFalse((self.film/'meta.json').exists())
            run()
            run()
            self.assertEqual([c.args[0] for c in poll.call_args_list],['short','fresh'])
            self.assertEqual(submit.call_count,2)

    def test_protected_output(self):
        for name in ['.', '..', '../img', r'..\img', str(self.film), 'NUL', 'host.']:
            with self.subTest(name=name), self.assertRaisesRegex(SystemExit,'--name'):
                self.invoke('--name', name, '--dry-run')
        original = self.film / 'assets/clips/host/0001.jpg'
        original.parent.mkdir(parents=True)
        original.write_bytes(b'original')
        with self.assertRaisesRegex(SystemExit,'不是数字人'):
            self.invoke('--dry-run')
        original.with_name('meta.json').write_text('{"workflow":"vidu-s3","shots":[]}')
        counts = original.parent.parent / 'counts.json'
        counts.write_text('{"host":1}')
        with patch.object(g,'process_shot',return_value='bad'), \
             patch.object(g,'extract_clip_frames',return_value=[original]), \
             self.assertRaisesRegex(SystemExit,'抽帧不足'):
            self.invoke('--offline')
        self.assertEqual(original.read_bytes(),b'original')
        with tempfile.TemporaryDirectory(dir=counts.parent) as stage:
            ready = Path(stage)/'ready'
            ready.mkdir()
            (ready/'0001.jpg').write_bytes(b'new')
            with patch.object(Path,'replace',side_effect=OSError('write failed')), self.assertRaises(OSError):
                g.publish_frames(self.film,'host',ready,2)
        self.assertEqual(original.read_bytes(),b'original')
        self.assertEqual(json.loads(counts.read_text()),{'host':1})

    def test_external_video_requires_explicit_import(self):
        self.shots.write_text('[{"id":"manual","t0":0,"t1":3}]')
        clip = self.film / 'host_gen/vidu-s3/manual/clip.mp4'
        clip.parent.mkdir(parents=True)
        clip.write_bytes(b'external')
        with patch.object(g,'validate_video') as check:
            with self.assertRaisesRegex(SystemExit,'import-clips'):
                self.invoke('--offline','--dry-run')
            self.invoke('--offline','--dry-run','--import-clips')
            check.assert_called_once_with(clip,3)
            clip.with_name('task.json').write_text('{}')
            with self.assertRaisesRegex(SystemExit,'未完成'):
                self.invoke('--offline','--dry-run','--import-clips')
        self.http.assert_not_called()

    def test_numeric_frame_order(self):
        folder = self.film / 'frames'
        def emit(*args,**kw):
            for n in [10000,9999,1000,1001,999,10001]:
                (folder / f'{n:04d}.jpg').touch()
        with patch.object(subprocess,'run',side_effect=emit):
            frames = g.extract_clip_frames('fixture',folder,30,64,64)
        self.assertEqual([int(f.stem) for f in frames],[999,1000,1001,9999,10000,10001])

    @unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg required')
    def test_short_video_with_long_audio_rejected_before_cache(self):
        video = self.film / 'short.mp4'
        subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','color=s=64x64:r=30:d=1',
                        '-f','lavfi','-i','sine=duration=4','-c:v','mpeg4','-c:a','aac',str(video)],check=True)
        self.assertAlmostEqual(g.ff_dur(video),4,places=1)
        args = SimpleNamespace(redo=False,vidu_local='local',vidu_variant='mini')
        with patch.object(v,'run_cli',side_effect=lambda *a:shutil.copyfile(video,a[-1])), \
             self.assertRaisesRegex(RuntimeError,'视频轨道不足'):
            g.vidu_clip({'id':'a','dur':4},self.film,None,None,{'prompt':'test'},args)
        self.assertFalse((self.film / 'meta.json').exists())
        self.assertFalse((self.film / 'clip.mp4').exists())

    @unittest.skipUnless(shutil.which('node'), 'node required')
    def test_exported_inputs_must_match(self):
        film_js = self.film / 'film.js'
        film_js.write_text('original')
        with self.assertRaisesRegex(SystemExit,'旧版'):
            self.invoke('--dry-run')
        self.invoke('--shots',str(self.shots),'--dry-run')
        js = """import {hostInputs} from './scripts/lib/host_shots.mjs';
        console.log(JSON.stringify(hostInputs(process.argv[1])))"""
        inputs = json.loads(subprocess.check_output(
            ['node','--input-type=module','-e',js,str(self.film)],cwd=Path(g.__file__).parents[1]))
        self.shots.write_text(json.dumps(dict(inputs=inputs,shots=[dict(t0=0,t1=5)])))
        self.invoke('--dry-run')
        for name in ['timeline.json','film.js','script.json']:
            file = self.film/name
            old = file.read_bytes() if file.exists() else None
            file.write_bytes((old or b'{}') + b' ')
            with self.subTest(name=name), self.assertRaisesRegex(SystemExit,'已过期'):
                self.invoke('--dry-run')
            if old is not None:
                file.write_bytes(old)
        self.http.assert_not_called()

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
        keys = {'ARK_API_KEY': 'image-test-key', 'VOLC_SPEECH_API_KEY': 'speech-test-key'}
        with patch.dict(os.environ, keys), patch('subprocess.run') as call:
            v.run_cli(self.film, 'mini', self.image, 'speech.wav', segments, 6.3, self.film / 'output.mp4')
        self.assertTrue(keys.keys().isdisjoint(call.call_args.kwargs['env']))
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
            record = cache / 'a/meta.json'
            saved_meta = record.read_bytes()
            legacy = json.loads(saved_meta)
            del legacy['source']
            record.write_text(json.dumps(legacy))
            self.invoke('--offline','--dry-run')
            self.assertEqual(submit.call_count, 2)
            record.write_bytes(saved_meta)
            pending = cache / 'a/task.json'
            pending.write_text('{}')
            with self.assertRaisesRegex(SystemExit,'未完成'):
                self.invoke('--offline','--dry-run')
            pending.unlink()
            with self.assertRaisesRegex(SystemExit,'不匹配'):
                self.invoke('--offline','--prompt','changed')
            original = self.image.read_bytes()
            self.image.write_bytes(b'new portrait')
            with self.assertRaisesRegex(SystemExit,'不匹配'):
                self.invoke('--offline')
            self.image.write_bytes(original)
            timeline = self.film / 'timeline.json'
            saved = timeline.read_bytes()
            timeline.write_bytes(saved + b' ')
            with self.assertRaisesRegex(SystemExit,'时间线或镜头位置'):
                self.invoke('--offline')
            timeline.write_bytes(saved)
            (self.film / 'voice.wav').write_bytes(b'replaced')
            with self.assertRaisesRegex(SystemExit,'已更换'):
                self.invoke('--offline')
            (self.film / 'voice.wav').unlink()
            with patch.object(g,'build_frames',side_effect=AssertionError('dry run must not publish')):
                self.invoke('--offline','--dry-run')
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
