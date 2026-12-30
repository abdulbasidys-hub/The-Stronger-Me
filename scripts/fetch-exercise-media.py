"""Copy existing silent exercise demonstrations; only change their file format.

Run with Python, Pillow and imageio-ffmpeg installed. Source movements and speed
are preserved; no synthetic poses or generated animation frames are added.
"""
import concurrent.futures
import json
from pathlib import Path
import subprocess
import urllib.request
from PIL import Image
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public' / 'media' / 'exercises'
ORIGINALS = ROOT / '.cache' / 'exercise-references'
SOURCES = [
    dict(kind='march', title='Marching in place', author='Focus Fitness / FlabFix', page='https://flabfix.com/how-to-do-marching-in-place-exercise-properly/', url='https://flabfix.com/wp-content/uploads/2019/06/Marching-in-Place.gif'),
    dict(kind='pushup', title='Wall push-ups', author='Focus Fitness / FlabFix', page='https://flabfix.com/how-to-do-wall-push-ups-exercise-properly/', url='https://flabfix.com/wp-content/uploads/2019/02/Wall-Push-Ups.gif'),
    dict(kind='squat', title='Air squat', author='Focus Fitness / FlabFix', page='https://flabfix.com/how-to-do-air-squat-exercises-properly/', url='https://flabfix.com/wp-content/uploads/2019/08/Air-Squat.gif'),
    dict(kind='stretch', title='Standing side stretch', author='Physitrack', page='https://us.physitrack.com/home-exercise-video/standing-side-stretch', url='https://media.physitrack.com/exercises/5d088e7d-92ac-4386-865b-05183c92484e/en/video_1280x720.mp4', format='mp4'),
    dict(kind='bird', title='Bird-dog', author='Healthline / RVO Health', page='https://www.healthline.com/health/bird-dog-exercise', url='https://media.post.rvohealth.io/wp-content/uploads/2022/02/bird-dog-exercise.gif'),
]

def process(source):
    key = source['kind']
    original = ORIGINALS / f'{key}.{source.get("format", "gif")}'
    if not original.exists():
        request = urllib.request.Request(source['url'], headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(request, timeout=45) as response:
            original.write_bytes(response.read())
    if source.get('format') == 'mp4':
        subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-loglevel', 'error', '-i', str(original), '-an', '-vf', 'scale=640:-2', '-c:v', 'libx264', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(OUT / f'{key}.mp4')], check=True)
        subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-loglevel', 'error', '-ss', '0.1', '-i', str(OUT / f'{key}.mp4'), '-frames:v', '1', str(OUT / f'{key}.jpg')], check=True)
        return {**source, 'video': f'/media/exercises/{key}.mp4', 'poster': f'/media/exercises/{key}.jpg', 'changes': 'Video resized to 640px and audio omitted; original full frame and movement preserved. Poster is a still source frame.'}
    with Image.open(original) as image:
        if image.format != 'GIF' or image.n_frames < 2:
            raise ValueError(f'{key} is not an animated GIF')
        frames = image.n_frames
        duration = 0
        # Use an actual source frame as the paused poster; no generated illustration.
        image.seek(min(1, frames - 1))
        image.convert('RGB').save(OUT / f'{key}.jpg', quality=88)
        for index in range(frames):
            image.seek(index)
            duration += image.info.get('duration', 100)
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-loglevel', 'error', '-i', str(original), '-an', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-fps_mode', 'vfr', '-c:v', 'libx264', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(OUT / f'{key}.mp4')], check=True)
    return {**source, 'video': f'/media/exercises/{key}.mp4', 'poster': f'/media/exercises/{key}.jpg', 'sourceFrames': frames, 'durationSeconds': duration / 1000, 'changes': 'Silent GIF converted to H.264 MP4; original movement, full frame, watermark, and timing preserved. Poster is a still source frame.'}

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    ORIGINALS.mkdir(parents=True, exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        results = list(pool.map(process, SOURCES))
    (OUT / 'sources.json').write_text(json.dumps(results, indent=2), encoding='utf-8')
    (ROOT / 'src' / 'exercise-media.json').write_text(json.dumps(results, indent=2), encoding='utf-8')
    for source in results:
        print(source['kind'], source.get('sourceFrames'), source.get('durationSeconds'), (OUT / f"{source['kind']}.mp4").stat().st_size)
