import sys
sys.path.insert(0,'.')
import lib
from lib import *
files=sys.argv[1:] or ['pagesA.py','pagesA2.py']
for f in files: exec(compile(open(f).read(),f,'exec'),globals())
print(len(lib.PAGES),'pages')
from finalize import finalize; finalize()
