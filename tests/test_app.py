import json
import threading
import unittest
from functools import partial
from http.server import ThreadingHTTPServer
from urllib.error import HTTPError
from urllib.request import urlopen
import app
import launch


class AppTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(('127.0.0.1', 0), partial(app.Handler, directory=str(app.ROOT)))
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f'http://127.0.0.1:{cls.server.server_port}'

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def test_health_and_launcher_identity(self):
        with urlopen(self.url+'/health') as response:
            self.assertEqual(json.load(response), {'status': 'ok'})
            self.assertEqual(response.headers['X-Singing-Trainer'], '1')
        self.assertTrue(launch.app_ready(self.url))

    def test_page_and_module(self):
        for path, content in [('/', b'Singing trainer'), ('/static/app.js', b'PitchDetector')]:
            with urlopen(self.url+path) as response:
                self.assertIn(content, response.read())
                self.assertEqual(response.headers['Cache-Control'], 'no-store')

    def test_private_files_and_traversal_are_not_served(self):
        for path in ['/.git/config','/AGENTS.md','/static/../README.md','/static/%2e%2e/README.md','/static/']:
            with self.assertRaises(HTTPError) as caught:
                urlopen(self.url+path)
            self.assertEqual(caught.exception.code,404)
            caught.exception.close()

    def test_no_runtime_packages(self):
        self.assertEqual(launch.pinned_requirements(),{})
