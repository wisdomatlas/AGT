import os
if os.environ.get('AGT_PUBLICATION_PERMISSION') != 'confirmed':
    raise SystemExit('Yazili yayin izni dogrulanmadan yayin yapilamaz.')
