"""Offline regression tests for metered media, AutoDL and local footage."""
import base64
import io
import json
import os
from pathlib import Path
import runpy
import shutil
import subprocess
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import wave

SCRIPTS = Path(__file__).resolve().parents[1] / 'scripts'
sys.path.insert(0, str(SCRIPTS))
import gen_host as host
import gen_prop
import volc_media
import voice_timing


class ModelPaths(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.image = self.root / 'portrait.png'
        self.image.write_bytes(b'fixture')
        self.enterContext(patch('env_util.load_env', return_value={}))
        self.enterContext(patch.dict(os.environ, {'AUTODL_API_KEY': 'fake-model-key',
                                                  'OTHER_API_KEY': 'fake-token',
                                                  'VOLC_SPEECH_API_KEY': 'test-speech-key',
                                                  'ARK_API_KEY': 'test-image-key',
                                                  'ARK_TTS_SPEAKER': ''}))
        for name in list(os.environ):
            if name.startswith('AUTODL_') and name != 'AUTODL_API_KEY':
                del os.environ[name]
        # 仅隔离识别模型，避免重置 sys.modules 导致 NumPy 被重复加载。
        previous = sys.modules.get('faster_whisper')
        if 'faster_whisper' in sys.modules:
            self.addCleanup(sys.modules.__setitem__, 'faster_whisper', previous)
        else:
            self.addCleanup(sys.modules.pop, 'faster_whisper', None)
        sys.modules['faster_whisper'] = None
        self.http = self.enterContext(patch('urllib.request.urlopen', side_effect=AssertionError('unexpected request')))

    def script(self, name, *args):
        with patch.object(sys, 'argv', [name, *map(str, args)]):
            return runpy.run_path(str(SCRIPTS / name), run_name='__main__')

    def test_prop_orientation(self):
        out = self.root / 'assets/img'
        (self.root / 'lib').mkdir()
        (self.root / 'lib/vert.css').touch()
        for css, expected in [('kit.css', 'sticker25d'), ('vert.css', 'ghibli')]:
            (self.root / 'index.html').write_text(f'<link href="lib/{css}">', 'utf8')
            with patch('sys.stdout', new_callable=io.StringIO) as log:
                self.script('gen_prop.py', out, 'cup', 'coffee', 'neon-pink', '--dry-run')
                self.assertIn('Fixed style ' + expected, log.getvalue())
                if css == 'vert.css':
                    self.assertNotIn('neon-pink', log.getvalue())
        with self.assertRaises(SystemExit):
            self.script('gen_prop.py', out, 'cup', 'coffee', '--style', 'sticker25d', '--dry-run')

    def test_upload_isolation(self):
        os.environ['AUTODL_UPLOAD_URL'] = 'https://upload.invalid'
        for header in (None, 'Bearer upload-only'):
            if header:
                os.environ['AUTODL_UPLOAD_AUTHORIZATION'] = header
            self.http.side_effect = [io.BytesIO(b'{"url":"https://cdn.invalid/file"}')]
            host.upload_file(self.image, {})
            self.assertEqual(self.http.call_args.args[0].get_header('Authorization'), header)
        self.http.side_effect = [io.BytesIO(b'{}')]
        host.request_json('https://www.autodl.art/test', {})
        req = self.http.call_args.args[0]
        self.assertEqual(req.get_header('Authorization'), 'fake-model-key')
        self.assertNotIn('Authorization', req.headers)  # redirects must not inherit this header
        os.environ['AUTODL_UPLOAD_CMD'] = 'upload {path}'
        with patch('subprocess.run', return_value=SimpleNamespace(returncode=0, stdout='https://cdn.invalid/file')) as run:
            host.upload_file(self.image, {})
            for name in ('AUTODL_API_KEY', 'ARK_API_KEY', 'VOLC_SPEECH_API_KEY', 'OTHER_API_KEY'):
                self.assertNotIn(name, run.call_args.kwargs['env'])

    def h3(self):
        args = SimpleNamespace(provider='minimax', offline=False, redo=False, timeout=3, poll=1)
        with patch.object(host, 'validate_video'), patch.object(host, 'slice_audio', side_effect=lambda *a: a[-1].write_bytes(b'voice')), \
             patch.object(host, 'download', side_effect=lambda _, p: p.write_bytes(b'video')):
            return host.process_shot(dict(id='one', t0=0, t1=4, dur=4), film=self.root,
                host_root=self.root, voice_track=None, image_path=self.image, image_sha=host.sha256(self.image),
                resolution='768p横', orientation='horizontal', default_prompt='Nod.', seed=None,
                args=args, upload_cache={})

    def test_h3_cache_and_redaction(self):
        def api(url, body=None, timeout=None):
            if body:
                return {'task_id':'abc', 'echo':body}, ''
            return {'data':{'status':'SUCCESS', 'results':[{'url':'https://cdn.invalid/clip.mp4?secret=token'}]}}, ''
        with patch.object(host,'request_json',side_effect=api) as http:
            self.h3()
            for setting, value in [('AUTODL_IMAGE_URL','https://a.invalid/img?secret=1'),
                                   ('AUTODL_IMAGE_URL','https://b.invalid/img?secret=2'),
                                   ('AUTODL_WORKFLOW','alternate'),
                                   ('AUTODL_SUBMIT_URL','https://test.invalid/start?secret=3'),
                                   ('AUTODL_RESULT_URL','https://test.invalid/check/{task_id}')]:
                count = http.call_count
                self.h3()
                self.assertEqual(http.call_count, count)
                os.environ[setting] = value
                self.h3()
                self.assertEqual(http.call_count, count + 2)
        for file in self.root.rglob('*.json'):
            self.assertNotRegex(file.read_text('utf-8'), 'base64,|secret=|fake-model-key')

    def test_h3_failure_vs_network_interruption(self):
        with patch.object(host,'request_json',side_effect=[
            ({'task_id':'failed-id'}, ''), ({'data':{'status':'FAILED'}}, ''),
            ({'task_id':'live-id'}, '')]) as http:
            with self.assertRaisesRegex(SystemExit,'已失败'):
                self.h3()
            pending = self.root / 'one/task.json'
            self.assertFalse(pending.exists())
            with patch.object(host, 'poll_result', side_effect=TimeoutError('network')):
                with self.assertRaisesRegex(SystemExit,'network'):
                    self.h3()
            self.assertEqual(http.call_count,3)
            self.assertNotIn('base64', pending.read_text())
            with patch.object(host, 'poll_result', return_value='https://test.invalid/video.mp4') as poll:
                self.h3()
                self.assertEqual(poll.call_args.args[1], 'live-id')
            self.assertEqual(http.call_count,3)
            self.assertFalse(pending.exists())

    def test_volc_key_source(self):
        with patch.object(volc_media, 'parse_env', return_value={'ARK_API_KEY': 'local-test-key'}) as read:
            with patch.dict(os.environ, {'ARK_API_KEY': 'env-test-key'}):
                self.assertEqual(volc_media.key_for('ARK_API_KEY'), 'env-test-key')
                read.assert_not_called()
            with patch.dict(os.environ, {'ARK_API_KEY': '', 'OTHER_API_KEY': 'unused'}):
                self.assertEqual(volc_media.key_for('ARK_API_KEY'), 'local-test-key')
                read.assert_called_once_with(volc_media.ROOT / '.env')
        self.http.assert_not_called()

    @patch.dict(os.environ, {'ARK_API_KEY': 'image-test-key'})
    def test_volc_sticker(self):
        import gen_prop
        data = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
        url = 'https://cdn.invalid/test.png'
        png = base64.b64decode(data)
        self.http.side_effect = [
            io.BytesIO(json.dumps({'data': [{'url': url}]}).encode()),
            io.BytesIO(png),
            io.BytesIO(json.dumps({'data': [{'b64_json': data}]}).encode())]
        path = gen_prop.seedream_generate('coffee')
        try:
            self.assertEqual(path.read_bytes(), png)
        finally:
            path.unlink()
            path.parent.rmdir()
        req = self.http.call_args_list[0].args[0]
        self.assertEqual(req.full_url, 'https://ark.cn-beijing.volces.com/api/v3/images/generations')
        self.assertEqual(req.get_header('Authorization'), 'Bearer image-test-key')
        self.assertNotIn('Authorization', req.headers)
        body = json.loads(req.data)
        self.assertEqual(body['model'], 'doubao-seedream-5-5-261028')
        self.assertEqual(body['size'], '1600x1600')
        self.assertIsNone(req.get_header('X-api-key'))
        self.assertNotIn('sequential_image_generation', body)  # 5.5 不接受组图参数
        self.assertEqual(body['background'], 'transparent')
        self.assertEqual(body['output_format'], 'png')
        self.assertEqual(self.http.call_args_list[1].args[0], url)
        self.assertEqual(volc_media.sticker('coffee'), png)

    def test_unknown_provider_fails_before_billing(self):
        path = self.root / 'script.json'
        path.write_text(json.dumps({'tts':'unsupported', 'lines':[{'id':'x','text':'甲'}]}))
        with self.assertRaises(SystemExit):
            self.script('temp_voice.py', path)
        with self.assertRaises(SystemExit):
            self.script('gen_prop.py', self.root, 'cup', 'coffee', '--provider', 'unsupported')
        with patch.dict(os.environ, {'GEN_PROP_PROVIDER':'unsupported'}), self.assertRaises(SystemExit):
            self.script('gen_prop.py', self.root, 'cup', 'coffee')
        self.http.assert_not_called()

    def tts_response(self, pcm, words=None):
        events = [{'event': 'ready'}]
        for chunk in (pcm[:12000], pcm[12000:]):
            if chunk:
                events.append({'event':'audio', 'audio':base64.b64encode(chunk).decode()})
        if words:
            events.append({'event':'alignment', 'words':words})
        events.append({'event':'final', 'is_final':True, 'reason':'TTS_STREAM_FINAL_REASON_CLOSED'})
        return io.BytesIO(b''.join(json.dumps(o).encode()+b'\n' for o in events))

    @unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg required')
    def test_native_timing_and_silence_fallback(self):
        spoken = b'\x00\x20\x00\xe0' * 3000
        pcm = spoken + bytes(24000) + spoken
        words = [{'word':'甲','startTime':0,'endTime':.25}, {'word':'乙','startTime':.75,'endTime':1}]
        self.http.side_effect = [self.tts_response(pcm, words)]
        path = self.root / 'script.json'
        path.write_text(json.dumps({'tts':'doubao','voice':'zh-CN-YunxiNeural','lines':[{'id':'x','text':'甲乙'}]}))
        state = self.script('temp_voice.py',path)
        req = self.http.call_args.args[0]
        self.assertEqual(req.full_url, f'{volc_media.TTS_URL}/{volc_media.DEFAULT_SPEAKER}/streaming')
        self.assertEqual(req.get_header('X-api-key'),'test-speech-key')
        self.assertIsNone(req.get_header('X-api-resource-id'))
        self.assertNotIn('X-api-key',req.headers)
        request = json.loads(req.data)
        self.assertEqual(request['model_id'], 'doubao-seed-tts-3.0')
        self.assertTrue(request['enable_subtitle'])
        self.assertEqual(state['beats'][0]['timing'],'doubao')
        self.assertAlmostEqual(state['beats'][0]['chars'][1][1],.90,places=2)
        wav = self.root / 'voice/x.wav'
        approx, source = state['align_words'](wav, '甲乙')
        self.assertEqual(source,'estimated')
        self.assertGreater(approx[1][1], .70)
        self.assertEqual(self.script('temp_voice.py',path,'--asr')['beats'][0]['timing'],'doubao')
        self.assertEqual(self.http.call_count,1)
        self.http.side_effect = [io.BytesIO(b'{"event":"audio","audio":"AAAAAA=="}\n')]
        with self.assertRaisesRegex(RuntimeError,'不完整'):
            volc_media.synthesize('甲乙', self.root / 'bad.wav', volc_media.DEFAULT_SPEAKER, '+0%')

    @unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg required')
    def test_resume_metered_audio_after_interruption(self):
        path = self.root / 'script.json'
        path.write_text(json.dumps({'lines':[{'id':'a', 'text':'甲'}, {'id':'b','text':'乙'}]}))
        pcm = b'\x00\x20\x00\xe0' * 6000
        self.http.side_effect = [self.tts_response(pcm), TimeoutError(), self.tts_response(pcm)]
        with self.assertRaises(RuntimeError):
            self.script('temp_voice.py', path)
        self.assertFalse((self.root / 'timeline.json').exists())
        self.assertEqual(len(self.script('temp_voice.py', path)['beats']), 2)
        requests = [json.loads(call.args[0].data)['text'] for call in self.http.call_args_list]
        self.assertEqual(requests, ['甲', '乙', '乙'])

    @unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg required')
    def test_tts3_trim_repeat_alignment_and_word_to_chars(self):
        # 200 ms 前导静音，1 秒人声，200 ms 尾静音。第二段重复第一段的词。
        pcm = bytes(9600) + b'\x00\x20\x00\xe0' * 12000 + bytes(9600)
        first = {'word': '咖啡', 'startTime': .2, 'endTime': .6}
        second = {'word': '贵', 'startTime': .95, 'endTime': 1.2}
        events = [{'event':'audio', 'audio':base64.b64encode(pcm).decode()},
                  {'event':'alignment', 'words':[first]},
                  {'event':'alignment', 'words':[first, None, second]},
                  {'event':'final', 'is_final':True, 'reason':'TTS_STREAM_FINAL_REASON_CLOSED'}]
        self.http.side_effect = [io.BytesIO(b''.join(json.dumps(e).encode()+b'\n' for e in events))]
        path = self.root / 'script.json'
        data = {'rate':'+10%', 'lines':[{'id':'x','text':'咖啡，贵。'}]}
        path.write_text(json.dumps(data))
        result = self.script('temp_voice.py', path)
        beat = result['beats'][0]
        self.assertEqual(beat['timing'], 'doubao')
        self.assertEqual(len(result['meta']['x']['words']), 2)
        self.assertEqual(''.join(c for c, _ in beat['chars']), '咖啡，贵。')
        times = [t for c, t in beat['chars']]
        self.assertEqual(times, sorted(times))
        self.assertLessEqual(times[-1], beat['end'])
        for i, expected in [(0, .18), (1, .38), (3, .93)]:
            self.assertAlmostEqual(times[i], expected, delta=.002)
        self.assertEqual(json.loads(self.http.call_args.args[0].data)['voice_settings']['speed'], 1.1)
        data['voice'] = volc_media.DEFAULT_SPEAKER
        path.write_text(json.dumps(data))
        self.assertEqual(self.script('temp_voice.py', path, '--asr')['beats'][0], beat)
        self.http.assert_called_once()

    @unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg required')
    def test_missing_subtitle_and_old_cache_realign_without_resynthesis(self):
        path = self.root / 'script.json'
        path.write_text(json.dumps({'tts':'doubao', 'lines':[{'id':'x','text':'甲乙'}]}))
        self.http.side_effect = [self.tts_response(b'\x00\x20\x00\xe0' * 12000)]
        state = self.script('temp_voice.py', path)
        self.assertEqual(state['beats'][0]['timing'], 'estimated')
        self.assertEqual(self.http.call_args.args[0].full_url, f'{volc_media.TTS_URL}/{volc_media.DEFAULT_SPEAKER}/streaming')
        self.assertIsNone(self.http.call_args.args[0].get_header('Authorization'))
        meta = self.root / 'voice/words.json'
        old = json.loads(meta.read_text('utf-8'))
        del old['x']['timing']
        d = state['dur'](self.root / 'voice/x.wav')
        old['x']['words'] = [['甲', 0, d/2], ['乙', d/2, d]]
        meta.write_text(json.dumps(old))
        self.assertEqual(self.script('temp_voice.py', path)['beats'][0]['timing'], 'estimated')
        self.assertEqual(self.http.call_count, 1)

    @unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg required')
    def test_new_caption_retimes_cached_voice_and_detects_stale_inputs(self):
        pcm = b'\x00\x20\x00\xe0' * 12000
        self.http.side_effect = [self.tts_response(pcm)]
        path = self.root / 'script.json'
        def script(text, **fields):
            line = {'id':'x','say':'二零二六','text':text,**fields}
            path.write_text(json.dumps({'tts':'doubao','lines':[line]}),'utf-8')
        script('二零二六')
        self.script('temp_voice.py',path)
        script('2026')
        result = self.script('temp_voice.py',path)
        self.assertEqual(self.http.call_count,1)
        chars = result['beats'][0]['chars']
        self.assertEqual(''.join(c for c, _ in chars), '2026')
        for (_, t), expected in zip(chars, [.15, .4, .65, .9]):
            self.assertAlmostEqual(t, expected, delta=.0002)  # FFmpeg 重采样会多几个采样点
        self.assertEqual(result['tl']['script_sha256'],host.sha256(path))
        if shutil.which('node'):
            for delta in (dict(say='两千零二十六'),dict(gap=2)):
                script('2026', **delta)
                check = subprocess.run(['node',str(SCRIPTS/'render.mjs'),'--dir',str(self.root),'--host-shots'],
                                       capture_output=True,timeout=15)
                self.assertEqual(check.returncode,2,check.stderr)
                self.assertIn('temp_voice.py',check.stdout.decode())
                self.assertFalse((self.root/'out/host_shots.json').exists())
        self.assertEqual(self.http.call_count,1)

    def test_sparse_or_overlapping_stamps_are_unreliable(self):
        self.assertFalse(voice_timing.usable([['元',7.9,8]],'这杯咖啡的售价是二十元平台抽走了五元',8))
        self.assertFalse(voice_timing.usable([['元',0,8]],'元元元元',8))
        self.assertFalse(voice_timing.usable([['甲',0,5],['乙',3,8]],'甲乙',8))
        self.assertFalse(voice_timing.usable([['甲乙',5,8]],'甲乙',8))
        self.assertTrue(voice_timing.usable([['甲',0,1],['乙',7,8]],'甲，乙。',8))

    @unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg required')
    def test_replaced_final_voice(self):
        path = self.root / 'script.json'
        path.write_text(json.dumps({'tts':'doubao','lines':[{'id':'a','text':'甲乙'}]}))
        final = self.root / 'voice/a.final.wav'
        final.parent.mkdir()
        for length in (1,2):
            with wave.open(str(final),'wb') as w:
                w.setparams((1,2,48000,0,'NONE',''))
                w.writeframes(b'\x00\x20\x00\xe0' * 24000 * length)
            beat = self.script('temp_voice.py',path,'--asr')['beats'][0]
            self.assertAlmostEqual(beat['end'] - beat['start'],length,places=2)
        self.http.assert_not_called()

    def test_explicit_voice_and_edge(self):
        path = self.root / 'script.json'
        for tts, voice, expected in [('edge','zh-CN-YunxiNeural','zh-CN-YunxiNeural'),
                                     ('doubao','custom-voice','custom-voice'),
                                     ('doubao','','configured'),
                                     ('doubao','zh-CN-XiaoxiaoNeural','configured')]:
            path.write_text(json.dumps(dict(tts=tts,voice=voice,lines=[])))
            with patch.dict(os.environ, {'ARK_TTS_SPEAKER':'configured'}):
                self.assertEqual(self.script('temp_voice.py',path)['VOICE'],expected)

    @unittest.skipUnless(shutil.which('ffmpeg'), 'ffmpeg required')
    def test_local_extract_without_downloader(self):
        clip = self.root / 'input.mp4'
        subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','color=s=64x36:r=30:d=0.2',
                        '-c:v','mpeg4',str(clip)],check=True)
        cfg = self.root / 'clips.json'
        cfg.write_text(json.dumps({'out':'clips','clips':{'example':['input.mp4',0,.2]}}))
        with patch('shutil.which',return_value=None), patch.object(Path,'home',return_value=self.root), \
             patch.dict(os.environ, {'YTDLP_BIN':''}):
            self.script('footage.py','extract',cfg)
            self.assertTrue((self.root / 'clips/example/0001.jpg').is_file())
            with self.assertRaisesRegex(SystemExit,'yt-dlp'):
                self.script('footage.py','search','example')
