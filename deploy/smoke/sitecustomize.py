"""Only for deploy/smoke/run.py: sends calls meant for OpenAI to fake_openai.py.

Python imports this file at start because the test puts its folder on
PYTHONPATH. The image itself does not contain it.
"""

import httpx

_post = httpx.Client.post


def post(self, url, *args, **kwargs):
    return _post(self, str(url).replace("https://api.openai.com", "http://fake-openai:9000"), *args, **kwargs)


httpx.Client.post = post
