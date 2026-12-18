"""Offline regression tests for Agent Plan, legacy inputs, AutoDL and local footage."""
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
import ark_plan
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
                                                  'TOKEN_PLAN_API_KEY': 'fake-token',
                                                  'ARK_AGENT_PLAN_API_KEY': 'test-plan-key',
                                                  'ARK_TTS_SPEAKER': ''}))
        for name in list(os.environ):
            if name.startswith(('AUTODL_', 'QWEN_')) and name != 'AUTODL_API_KEY':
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
            self.assertNotIn('AUTODL_API_KEY', run.call_args.kwargs['env'])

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

    def test_agent_plan_key_source(self):
        with patch.object(ark_plan, 'parse_env', return_value={'ARK_AGENT_PLAN_API_KEY': 'local-test-key'}) as read:
            with patch.dict(os.environ, {'ARK_AGENT_PLAN_API_KEY': 'env-test-key'}):
                self.assertEqual(ark_plan.api_key(), 'env-test-key')
                read.assert_not_called()
            with patch.dict(os.environ, {'ARK_AGENT_PLAN_API_KEY': '', 'TOKEN_PLAN_API_KEY': 'unused'}):
                self.assertEqual(ark_plan.api_key(), 'local-test-key')
                read.assert_called_once_with(ark_plan.ROOT / '.env.agent-plan.local')
        self.http.assert_not_called()

    def test_agent_plan_sticker(self):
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
        self.assertEqual(req.full_url, 'https://ark.cn-beijing.volces.com/api/plan/v3/images/generations')
        self.assertEqual(req.get_header('Authorization'), 'Bearer test-plan-key')
        self.assertNotIn('Authorization', req.headers)
        body = json.loads(req.data)
        self.assertEqual(body['model'], 'doubao-seedream-5.5')
        self.assertEqual(body['background'], 'transparent')
        self.assertEqual(body['output_format'], 'png')
        self.assertEqual(self.http.call_args_list[1].args[0], url)
        self.assertEqual(ark_plan.sticker('coffee'), png)

    def test_qwen_image_formats(self):
        data = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
        for image in (data, 'data:image/png;base64,' + data, {'b64_json':data}, 'https://cdn.invalid/file'):
            response = {'output':{'choices':[{'message':{'content':[{'image':image}]}}]}}
            self.http.side_effect = [io.BytesIO(json.dumps(response).encode()), io.BytesIO(base64.b64decode(data))]
            raw = gen_prop.qwen_generate('prompt', self.root, 'prop')
            try:
                self.assertEqual(raw.read_bytes(), base64.b64decode(data))
            finally:
                shutil.rmtree(raw.parent)
        self.assertEqual(self.http.call_count,5)

    @unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg required')
    def test_native_timing_and_silence_fallback(self):
        spoken = b'\x00\x20\x00\xe0' * 3000
        pcm = spoken + bytes(24000) + spoken
        words = [{'word':'甲','startTime':0,'endTime':.25}, {'word':'乙','startTime':.75,'endTime':1}]
        events = [{'code':0, 'data':base64.b64encode(pcm[:24000]).decode()},
                  {'code':0, 'data':base64.b64encode(pcm[24000:]).decode(),'sentence':{'words':words}},
                  {'code':20000000}]
        stream = io.BytesIO(b''.join(json.dumps(o).encode()+b'\n' for o in events))
        self.http.side_effect = [stream]
        path = self.root / 'script.json'
        path.write_text(json.dumps({'tts':'qwen','voice':'zh-CN-YunxiNeural','lines':[{'id':'x','text':'甲乙'}]}))
        state = self.script('temp_voice.py',path)
        req = self.http.call_args.args[0]
        self.assertEqual(req.full_url,'https://openspeech.bytedance.com/api/v3/plan/tts/unidirectional')
        self.assertEqual(req.get_header('X-api-key'),'test-plan-key')
        self.assertEqual(req.get_header('X-api-resource-id'),'seed-tts-2.0')
        self.assertNotIn('X-api-key',req.headers)
        request = json.loads(req.data)['req_params']
        self.assertEqual(request['speaker'],ark_plan.DEFAULT_SPEAKER)
        self.assertTrue(request['audio_params']['enable_subtitle'])
        self.assertEqual(state['beats'][0]['timing'],'doubao')
        self.assertAlmostEqual(state['beats'][0]['chars'][1][1],.90,places=2)
        wav = self.root / 'voice/x.wav'
        approx, source = state['align_words'](wav, '甲乙')
        self.assertEqual(source,'estimated')
        self.assertGreater(approx[1][1], .70)
        self.assertEqual(self.script('temp_voice.py',path,'--asr')['beats'][0]['timing'],'doubao')
        self.assertEqual(self.http.call_count,1)
        self.http.side_effect = [io.BytesIO(b'{"code":0,"data":"AAAAAA=="}\n')]
        with self.assertRaisesRegex(SystemExit,'不完整'):
            ark_plan.synthesize('甲乙', self.root / 'bad.wav', ark_plan.DEFAULT_SPEAKER, '+0%')

    @unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg required')
    def test_missing_subtitle_and_old_cache_realign_without_resynthesis(self):
        raw = io.BytesIO()
        with wave.open(raw, 'wb') as wav:
            wav.setparams((1, 2, 48000, 0, 'NONE', ''))
            wav.writeframes(b'\x00\x20\x00\xe0' * 24000)
        path = self.root / 'script.json'
        path.write_text(json.dumps({'tts':'qwen', 'lines':[{'id':'x','text':'甲乙'}]}))
        response = {'code':0,'data':base64.b64encode(raw.getvalue()[44:]).decode()}
        self.http.side_effect = [io.BytesIO(json.dumps(response).encode()+b'\n{"code":20000000}\n')]
        state = self.script('temp_voice.py', path)
        self.assertEqual(state['beats'][0]['timing'], 'estimated')
        self.assertEqual(self.http.call_args.args[0].full_url,ark_plan.TTS_URL)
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
        raw = io.BytesIO()
        with wave.open(raw, 'wb') as wav:
            wav.setparams((1, 2, 48000, 0, 'NONE', ''))
            wav.writeframes(b'\x00\x20\x00\xe0' * 24000)
        pcm = b'\x00\x20\x00\xe0' * 6000
        response = {'code':0,'data':base64.b64encode(pcm).decode()}
        self.http.side_effect = [io.BytesIO(json.dumps(response).encode()+b'\n{"code":20000000}\n')]
        path = self.root / 'script.json'
        def script(text, **fields):
            line = {'id':'x','say':'二零二六','text':text,**fields}
            path.write_text(json.dumps({'tts':'qwen','lines':[line]}),'utf-8')
        script('二零二六')
        self.script('temp_voice.py',path)
        script('2026')
        result = self.script('temp_voice.py',path)
        self.assertEqual(self.http.call_count,1)
        self.assertEqual([t for _,t in result['beats'][0]['chars']],[.15,.4,.65,.9])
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
        path.write_text(json.dumps({'tts':'qwen','lines':[{'id':'a','text':'甲乙'}]}))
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
                                     ('qwen','longanlingxin','configured'),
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
