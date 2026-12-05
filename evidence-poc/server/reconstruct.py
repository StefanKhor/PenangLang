"""CPU structure-from-motion fallback. Outputs measured feature points, not a mesh."""
import json
import sys
from pathlib import Path
import pycolmap

def emit(**kwargs):
    print(json.dumps(kwargs), flush=True)

if '--check' in sys.argv:
    emit(supported=True)
    raise SystemExit(0)

try:
    images, output = map(Path, sys.argv[1:3])
    output.mkdir(parents=True, exist_ok=True)
    database = output / 'features.db'
    # Retry uses a new database, never duplicated image IDs from the prior run.
    if database.exists():
        database.unlink()
    emit(state='processing', progress=.05, message='Finding shared visual features (CPU)…')
    pycolmap.extract_features(str(database), str(images), device=pycolmap.Device.cpu,
        extraction_options={'num_threads': 4, 'max_image_size': 1600})
    emit(state='processing', progress=.3, message='Matching overlapping photos (CPU)…')
    pycolmap.match_exhaustive(str(database), device=pycolmap.Device.cpu,
        matching_options={'num_threads': 4})
    emit(state='processing', progress=.55, message='Estimating camera positions and triangulating 3D points…')
    maps = pycolmap.incremental_mapping(str(database), str(images), str(output / 'sparse'),
        options={'num_threads': 4, 'min_model_size': 3, 'max_num_models': 1,
                 'max_runtime_seconds': 600})
    if not maps:
        raise ValueError('Not enough shared features to reconstruct the item. Keep it still and take overlapping views with the camera moving around it.')
    model = max(maps.values(), key=lambda m: m.num_points3D())
    if model.num_reg_images() < 3 or model.num_points3D() < 30:
        raise ValueError('Too few reliable views or 3D points. Capture more sharp, overlapping photographs.')
    points = [p for p in model.points3D.values() if p.error < 4 and p.track.length() >= 3]
    if len(points) < 30:
        raise ValueError('Too few points survived the quality filter. Add more overlapping views.')
    with (output / 'points.json').open('w') as f:
        json.dump({'positions':[float(v) for p in points for v in p.xyz],
                   'colors':[int(v) / 255 for p in points for v in p.color],
                   'registeredImages':model.num_reg_images(), 'points':len(points)}, f)
    emit(state='complete', progress=1, points=len(points), registeredImages=model.num_reg_images())
except Exception as error:
    emit(state='failed', message=str(error))
    raise SystemExit(1)
