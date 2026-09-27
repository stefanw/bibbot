import os
import zipfile

dist_dir = 'dist'
staging_dir = os.path.join(dist_dir, 'bibbot')
zip_path = os.path.join(dist_dir, 'bibbot.zip')

# Copy build and manifest to staging
import shutil
shutil.copy('manifest.json', os.path.join(staging_dir, 'manifest.json'))
shutil.copytree('build', os.path.join(staging_dir, 'build'), dirs_exist_ok=True)
shutil.copytree('assets', os.path.join(staging_dir, 'assets'), dirs_exist_ok=True)
shutil.copytree('options', os.path.join(staging_dir, 'options'), dirs_exist_ok=True)
shutil.copytree('popup', os.path.join(staging_dir, 'popup'), dirs_exist_ok=True)
shutil.copytree('icons', os.path.join(staging_dir, 'icons'), dirs_exist_ok=True)

with zipfile.ZipFile(zip_path, 'w', compression=zipfile.ZIP_DEFLATED) as z:
    for root, dirs, files in os.walk(staging_dir):
        for f in files:
            full_path = os.path.join(root, f)
            rel_path = os.path.relpath(full_path, staging_dir).replace('\\', '/')
            z.write(full_path, rel_path)

print(f'Successfully created {zip_path} with {len(z.namelist())} entries.')
