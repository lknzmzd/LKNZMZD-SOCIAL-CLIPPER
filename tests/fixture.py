"""Run a real Social Manager handler in dry-run mode against memory only."""
import sys
import secrets
from pathlib import Path
from http.server import HTTPServer
sys.path.insert(0,str(Path(sys.argv[1]).resolve()))
from social_manager import Store,handler_factory,WebAuth
from web_auth import new_access_key

port=int(sys.argv[2])
key,digest=new_access_key()
web=WebAuth(digest) if 'web' in sys.argv else None
store=Store(':memory:')
handler=handler_factory(store, 'test-member', 'Test Operator', None, secrets.token_urlsafe(24), port, None, web_auth=web)
server=HTTPServer(('127.0.0.1',port),handler)
print(key if web else 'ready',flush=True)
server.serve_forever()
