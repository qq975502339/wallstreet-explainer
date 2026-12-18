"""Offline checks for metered voice and image endpoints."""
import base64
import io
import json
import os
from pathlib import Path
from PIL import Image
import sys
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import HTTPError, URLError
import wave

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import env_util
import ark_plan
import volc_media


def stream(*events):
    return io.BytesIO(b''.join(json.dumps(e).encode() + b'\n' for e in events))


@patch.dict(os.environ, {'ARK_API_KEY': 'fake-image', 'VOLC_SPEECH_API_KEY': 'fake-speech'})
class VolcMediaTests(unittest.TestCase):
    def test_pixels(self):
        for w, h, valid in [(1600, 1600, True), (1800, 1450, False), (2048, 2048, False)]:
            buf = io.BytesIO()
            Image.new('RGBA', (w, h)).save(buf, 'PNG')
            data = buf.getvalue()
            with self.subTest(w=w, h=h):
                if valid:
                    self.assertEqual(volc_media.check_png(data), data)
                else:
                    with self.assertRaises(ValueError):
                        volc_media.check_png(data)

    def test_incomplete_audio(self):
        for last in [{'event': 'ready'}, {'event': 'error'},
                     {'event': 'final', 'reason': 'unexpected'}]:
            with self.assertRaises(RuntimeError):
                list(volc_media._events(stream({'event': 'audio', 'audio': 'AAA='}, last)))

    @patch('urllib.request.urlopen')
    def test_tts3(self, http):
        pcm = b'\x00\x20\x00\xe0' * 6000
        http.return_value = stream(
            {'event': 'ready', 'session_id': 'test'},
            {'event': 'audio', 'audio': base64.b64encode(pcm).decode()},
            {'event': 'alignment', 'text': '甲', 'words': [
                {'word': '甲', 'startTime': 0, 'endTime': 0.5}]},
            {'event': 'final', 'is_final': True, 'reason': 'TTS_STREAM_FINAL_REASON_CLOSED'})
        with tempfile.TemporaryDirectory() as tmp:
            dest = Path(tmp) / 'clip.wav'
            native = ark_plan.synthesize('甲', dest, ark_plan.DEFAULT_SPEAKER, '+0%')
            self.assertEqual(native, [['甲', 0, .5]])
            with wave.open(str(dest), 'rb') as wav:
                self.assertEqual(wav.getframerate(), 24000)
                self.assertEqual(wav.readframes(wav.getnframes()), pcm)
        http.assert_called_once()
        req = http.call_args.args[0]
        self.assertEqual(req.full_url, 'https://voice.cn-beijing.volces.com/api/v3/text-to-speech/'
                                       'multi_female_tuanzi_v3_uranus_bigtts/streaming')
        self.assertEqual(req.get_header('X-api-key'), 'fake-speech')
        self.assertIsNone(req.get_header('Authorization'))
        body = json.loads(req.data)
        self.assertEqual(body['model_id'], 'doubao-seed-tts-3.0')
        self.assertEqual(body['voice_settings']['speed'], 1)
        self.assertTrue(body['enable_subtitle'])
        self.assertEqual(body['output_format'], {'format':'pcm', 'sample_rate':24000})
        self.assertNotIn('X-api-key', req.headers)

    @patch('urllib.request.urlopen')
    def test_no_agent_plan_fallback(self, http):
        with patch.dict(os.environ, {'ARK_AGENT_PLAN_API_KEY': 'unused',
                                     'VOLC_SPEECH_API_KEY': '', 'ARK_API_KEY': ''}):
            with patch.object(volc_media, 'parse_env', return_value={}):
                for name in ['ARK_API_KEY', 'VOLC_SPEECH_API_KEY']:
                    with self.assertRaisesRegex(RuntimeError, name):
                        volc_media.key_for(name)
        http.assert_not_called()

    @patch('urllib.request.urlopen')
    def test_preflight_before_billing(self, http):
        with patch.object(volc_media, 'IMAGE_SIZE', '1800x1450'), self.assertRaises(ValueError):
            volc_media.sticker('cup')
        for voice in ('../other', 'a?token=b', 'id/streaming'):
            with self.assertRaises(ValueError):
                volc_media.synthesize('甲', None, voice, '+0%')
        with self.assertRaises(SystemExit):
            volc_media.synthesize('甲', None, 'test', '+101%')
        with patch.dict(os.environ, {'ARK_API_KEY': 'fake-image\nHeader: bad'}):
            with self.assertRaisesRegex(RuntimeError, '^ARK_API_KEY 格式无效$'):
                volc_media.sticker('cup')
        http.assert_not_called()

    @patch('urllib.request.urlopen')
    def test_image_rejects_invalid_responses(self, http):
        for items in ([], [{}], [{}, {}], [{'error': 'fake-image'}],
                      [{'url': 'http://cdn.invalid/signed'}], [{'b64_json': 'AAAA'}]):
            http.return_value = stream({'data': items})
            with self.assertRaises((RuntimeError, ValueError)) as raised:
                volc_media.sticker('cup')
            self.assertNotIn('fake-image', str(raised.exception))
            http.assert_called_once()
            http.reset_mock()

    @patch('urllib.request.urlopen')
    def test_secrets_not_echoed(self, http):
        signed = 'https://cdn.invalid/file?signature=private'
        http.side_effect = [HTTPError(signed, 401, 'fake-image', {}, io.BytesIO(b'fake-image')),
                            stream({'data': [{'url': signed}]}), URLError(signed)]
        for _ in range(2):
            with self.assertRaises(RuntimeError) as raised:
                volc_media.sticker('cup')
            self.assertNotRegex(str(raised.exception), 'private|fake-image|fake-speech')
        self.assertEqual(http.call_count, 3)

    def test_isolated_local_config(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(volc_media, 'ROOT', Path(tmp)):
            for name in ('VOLC_SPEECH_API_KEY', 'ARK_API_KEY'):
                os.environ.pop(name, None)
            (Path(tmp) / '.env').write_text('ARK_API_KEY=ignored\nVOLC_SPEECH_API_KEY=ignored')
            env_util.load_env(Path(tmp) / '.env')
            (Path(tmp) / '.env.volc.local').write_text('VOLC_SPEECH_API_KEY=local-speech')
            self.assertEqual(volc_media.key_for('VOLC_SPEECH_API_KEY'), 'local-speech')
            with self.assertRaisesRegex(RuntimeError, 'ARK_API_KEY'):
                volc_media.key_for('ARK_API_KEY')
            self.assertNotIn('VOLC_SPEECH_API_KEY', os.environ)

    @patch('urllib.request.urlopen')
    def test_broken_stream_preserves_existing_wav(self, http):
        final = {'event':'final', 'reason':'TTS_STREAM_FINAL_REASON_CLOSED', 'is_final':True}
        with tempfile.TemporaryDirectory() as tmp:
            dest = Path(tmp) / 'clip.wav'
            dest.write_bytes(b'original')
            for event in ({'event':'audio', 'audio':'AA=='}, {'event':'audio', 'audio':'!'},
                          {'event':'error', 'message':'fake-speech'}, {'event':'unexpected'}, {}):
                http.return_value = stream(event, final)
                with self.assertRaises(RuntimeError) as raised:
                    volc_media.synthesize('甲', dest, 'test', '+0%')
                self.assertNotIn('fake-speech', str(raised.exception))
                self.assertEqual(dest.read_bytes(), b'original')
