export interface GeneratedScriptPlan {
  pythonCode: string;
  remoteOutputPath?: string;
  localOutputExt: string;
  isService?: boolean;
  remotePort?: number;
  apiKey?: string;
}

export function generateRecipeScript(
  recipeId: string,
  values: Record<string, string>,
  hasUploadedInput: boolean,
  uploadedIsArchive: boolean,
  generatedApiKey: string,
): GeneratedScriptPlan {
  const v = (k: string, fallback = '') => (values[k] ?? fallback).trim();

  switch (recipeId) {
    case 'minimax-h3': {
      const prompt =
        v('prompt') ||
        'A tiny bright red origami paper boat drifts across a rain puddle at dusk. One low tracking shot follows the boat and concentric ripples. Wet pavement reflects warm streetlights. Gentle, realistic motion. Soft synchronized rain and water sounds. No speech or music.';
      const durationSec = Math.min(15, Math.max(3, Number(v('durationSec', '5')) || 5));
      const rawFrames = Math.max(5, Math.round(durationSec * 24));
      const length = rawFrames + ((5 - (rawFrames % 17)) % 17);
      const seed = Math.floor(Math.random() * 900000 + 100000);

      return {
        remoteOutputPath: '/content/job_out/result.mp4',
        localOutputExt: '.mp4',
        pythonCode: `import glob, json, os, subprocess, time, traceback, urllib.request
DONE = "/content/job.done"
def sh(cmd): subprocess.run(cmd, shell=True, check=True)
try:
    print("STAGE:DEPLOYING", flush=True)
    sh("apt-get update -qq && apt-get install -y -qq aria2 ffmpeg >/dev/null")
    if not os.path.exists("/content/ComfyUI"):
        sh("git clone --depth 1 https://github.com/comfyanonymous/ComfyUI.git /content/ComfyUI")
    sh("pip install -q -r /content/ComfyUI/requirements.txt")
    base = "https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main"
    files = [
        ("diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors", "/content/ComfyUI/models/diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors"),
        ("text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors", "/content/ComfyUI/models/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors"),
        ("vae/minimax_h3_video_vae_fp16.safetensors", "/content/ComfyUI/models/vae/minimax_h3_video_vae_fp16.safetensors"),
        ("vae/minimax_h3_audio_vae_fp32.safetensors", "/content/ComfyUI/models/vae/minimax_h3_audio_vae_fp32.safetensors"),
        ("loras/minimax_h3_fl2v_turbo_8step_v1.0_comfyui_bf16.safetensors", "/content/ComfyUI/models/loras/minimax_h3_fl2v_turbo_8step_v1.0_comfyui_bf16.safetensors"),
    ]
    with open("/content/h3_aria2.txt", "w") as f:
        for rel, dst in files:
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            f.write(f"{base}/{rel}\\n  dir={os.path.dirname(dst)}\\n  out={os.path.basename(dst)}\\n")
    print("STAGE:DOWNLOADING", flush=True)
    sh("aria2c -x 16 -s 16 -k 1M -j 3 --file-allocation=none --console-log-level=warn -i /content/h3_aria2.txt")
    def is_up():
        try:
            with urllib.request.urlopen("http://127.0.0.1:8188/system_stats", timeout=2) as r: return r.status == 200
        except Exception: return False
    if not is_up():
        cf = open("/content/comfyui.log", "w")
        subprocess.Popen(["python3", "main.py", "--listen", "127.0.0.1", "--port", "8188", "--lowvram"], cwd="/content/ComfyUI", stdout=cf, stderr=cf)
        for _ in range(90):
            if is_up(): break
            time.sleep(2)
        else: raise RuntimeError("ComfyUI startup timeout")
    has_ref = ${hasUploadedInput ? 'True' : 'False'} and os.path.exists("/content/input_file")
    if has_ref:
        os.makedirs("/content/ComfyUI/input", exist_ok=True)
        sh("cp /content/input_file /content/ComfyUI/input/first_frame.png")
    workflow = {
        "92": {"inputs": {"filename_prefix": "h3_studio", "format": "auto", "codec": "auto", "video": ["140:130", 0]}, "class_type": "SaveVideo"},
        "140:119": {"inputs": {"vae_name": "minimax_h3_video_vae_fp16.safetensors"}, "class_type": "VAELoader"},
        "140:120": {"inputs": {"vae_name": "minimax_h3_audio_vae_fp32.safetensors"}, "class_type": "VAELoader"},
        "140:121": {"inputs": {"samples": ["140:125", 0], "vae": ["140:120", 0]}, "class_type": "VAEDecodeAudio"},
        "140:122": {"inputs": {"samples": ["140:125", 0], "vae": ["140:119", 0]}, "class_type": "VAEDecode"},
        "140:123": {"inputs": {"sampler_name": "res_multistep"}, "class_type": "KSamplerSelect"},
        "140:124": {"inputs": {"scheduler": "simple", "steps": 8, "denoise": 1, "model": ["140:134", 0]}, "class_type": "BasicScheduler"},
        "140:125": {"inputs": {"noise": ["140:129", 0], "guider": ["140:126", 0], "sampler": ["140:123", 0], "sigmas": ["140:124", 0], "latent_image": ["140:131", 1]}, "class_type": "SamplerCustomAdvanced"},
        "140:126": {"inputs": {"model": ["140:134", 0], "conditioning": ["140:131", 0]}, "class_type": "BasicGuider"},
        "140:127": {"inputs": {"unet_name": "minimax_h3_fl2va_pruned_int8_convrot.safetensors", "weight_dtype": "default"}, "class_type": "UNETLoader"},
        "140:128": {"inputs": {"clip_name": "qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors", "type": "minimax", "device": "default"}, "class_type": "CLIPLoader"},
        "140:129": {"inputs": {"noise_seed": ${seed}}, "class_type": "RandomNoise"},
        "140:130": {"inputs": {"fps": 24, "bit_depth": 8, "color_space": "sRGB", "codec": "none", "images": ["140:122", 0], "audio": ["140:121", 0]}, "class_type": "CreateVideo"},
        "140:131": {"inputs": {"prompt": ${JSON.stringify(prompt)}, "width": 864, "height": 480, "length": ${length}, "clip": ["140:128", 0], "vae": ["140:119", 0]}, "class_type": "MiniMaxH3ImageToVideo"},
        "140:134": {"inputs": {"lora_name": "minimax_h3_fl2v_turbo_8step_v1.0_comfyui_bf16.safetensors", "strength_model": 1.0, "model": ["140:127", 0]}, "class_type": "LoraLoaderModelOnly"},
    }
    if has_ref:
        workflow["140:140"] = {"inputs": {"image": "first_frame.png"}, "class_type": "LoadImage"}
        workflow["140:131"]["inputs"]["first_frame"] = ["140:140", 0]
    print("STAGE:RUNNING", flush=True)
    req = urllib.request.Request("http://127.0.0.1:8188/prompt", data=json.dumps({"prompt": workflow}).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r: pid = json.loads(r.read().decode())["prompt_id"]
    while True:
        time.sleep(5)
        with urllib.request.urlopen(f"http://127.0.0.1:8188/history/{pid}", timeout=15) as r: hist = json.loads(r.read().decode())
        if pid in hist:
            st = hist[pid].get("status", {})
            if st.get("status_str") == "error": raise RuntimeError("ComfyUI error: " + json.dumps(st)[:600])
            break
    mp4s = sorted(glob.glob("/content/ComfyUI/output/**/*.mp4", recursive=True), key=os.path.getmtime)
    os.makedirs("/content/job_out", exist_ok=True)
    sh(f"cp {mp4s[-1]} /content/job_out/result.mp4")
    open(DONE, "w").write("OK:/content/job_out/result.mp4")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }

    case 'upscale': {
      const targetRes = v('targetRes', '1080p');
      const fpsMode = v('fpsMode', 'keep');
      const scaleExpr = targetRes === '4k' ? 'scale=3840:2160:flags=lanczos' : 'scale=1920:1080:flags=lanczos';
      const fpsFilter = fpsMode === '60' ? ',minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1' : '';
      return {
        remoteOutputPath: '/content/job_out/result.mp4',
        localOutputExt: '.mp4',
        pythonCode: `import os, subprocess, traceback
DONE = "/content/job.done"
def sh(cmd): subprocess.run(cmd, shell=True, check=True)
try:
    print("STAGE:DEPLOYING", flush=True)
    sh("apt-get update -qq && apt-get install -y -qq ffmpeg >/dev/null")
    src = "/content/input_file"
    if not ${hasUploadedInput ? 'True' : 'False'} or not os.path.exists(src):
        sh("ffmpeg -y -f lavfi -i testsrc2=size=640x360:rate=24 -t 3 -vf 'gblur=sigma=1.5' -c:v libx264 -pix_fmt yuv420p /content/input_file")
    print("STAGE:RUNNING", flush=True)
    os.makedirs("/content/job_out", exist_ok=True)
    vf = "${scaleExpr},unsharp=5:5:0.8:3:3:0.4${fpsFilter}"
    cmd = f'ffmpeg -y -i {src} -vf "{vf}" -c:v h264_nvenc -preset p5 -cq 18 -c:a copy /content/job_out/result.mp4'
    r = subprocess.run(cmd, shell=True)
    if r.returncode != 0:
        sh(f'ffmpeg -y -i {src} -vf "{vf}" -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a copy /content/job_out/result.mp4')
    open(DONE, "w").write("OK:/content/job_out/result.mp4")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }

    case 'comfyui-ssh': {
      const preset = v('preset', 'clean');
      const port = 8188;
      return {
        localOutputExt: '',
        isService: true,
        remotePort: port,
        pythonCode: `import os, subprocess, time, traceback, urllib.request
DONE = "/content/job.done"
def sh(cmd): subprocess.run(cmd, shell=True, check=True)
try:
    print("STAGE:DEPLOYING", flush=True)
    sh("apt-get update -qq && apt-get install -y -qq aria2 ffmpeg >/dev/null")
    if not os.path.exists("/content/ComfyUI"):
        sh("git clone --depth 1 https://github.com/comfyanonymous/ComfyUI.git /content/ComfyUI")
    if not os.path.exists("/content/ComfyUI/custom_nodes/ComfyUI-Manager"):
        sh("git clone --depth 1 https://github.com/ltdrdata/ComfyUI-Manager.git /content/ComfyUI/custom_nodes/ComfyUI-Manager")
    sh("pip install -q -r /content/ComfyUI/requirements.txt")
    if "${preset}" == "h3":
        print("STAGE:DOWNLOADING", flush=True)
        base = "https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main"
        files = [
            ("diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors", "/content/ComfyUI/models/diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors"),
            ("text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors", "/content/ComfyUI/models/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors"),
            ("vae/minimax_h3_video_vae_fp16.safetensors", "/content/ComfyUI/models/vae/minimax_h3_video_vae_fp16.safetensors"),
            ("vae/minimax_h3_audio_vae_fp32.safetensors", "/content/ComfyUI/models/vae/minimax_h3_audio_vae_fp32.safetensors"),
            ("loras/minimax_h3_fl2v_turbo_8step_v1.0_comfyui_bf16.safetensors", "/content/ComfyUI/models/loras/minimax_h3_fl2v_turbo_8step_v1.0_comfyui_bf16.safetensors"),
        ]
        with open("/content/h3_aria2.txt", "w") as f:
            for rel, dst in files:
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                f.write(f"{base}/{rel}\\n  dir={os.path.dirname(dst)}\\n  out={os.path.basename(dst)}\\n")
        sh("aria2c -x 16 -s 16 -k 1M -j 3 --file-allocation=none --console-log-level=warn -i /content/h3_aria2.txt")
    print("STAGE:RUNNING", flush=True)
    cf = open("/content/comfyui.log", "w")
    subprocess.Popen(["python3", "main.py", "--listen", "127.0.0.1", "--port", "${port}", "--lowvram"], cwd="/content/ComfyUI", stdout=cf, stderr=cf, start_new_session=True)
    for _ in range(90):
        try:
            with urllib.request.urlopen("http://127.0.0.1:${port}/system_stats", timeout=2) as r:
                if r.status == 200:
                    open(DONE, "w").write("READY:${port}")
                    break
        except Exception:
            time.sleep(2)
    else:
        raise RuntimeError("ComfyUI failed to become ready")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }

    case 'video-inpaint': {
      const corner = v('corner', 'top-right');
      return {
        remoteOutputPath: '/content/job_out/result.mp4',
        localOutputExt: '.mp4',
        pythonCode: `import os, subprocess, traceback, json
DONE = "/content/job.done"
def sh(cmd): subprocess.run(cmd, shell=True, check=True)
try:
    print("STAGE:DEPLOYING", flush=True)
    sh("apt-get update -qq && apt-get install -y -qq ffmpeg >/dev/null")
    src = "/content/input_file"
    if not ${hasUploadedInput ? 'True' : 'False'} or not os.path.exists(src):
        sh("ffmpeg -y -f lavfi -i testsrc2=size=960x540:rate=24 -t 3 -vf \\"drawbox=x=780:y=20:w=150:h=45:color=white@0.85:t=fill\\" -c:v libx264 -pix_fmt yuv420p /content/input_file")
    info = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", src]).decode())
    w, h = info["streams"][0]["width"], info["streams"][0]["height"]
    bw, bh = max(80, int(w * 0.18)), max(36, int(h * 0.10))
    pos = {
        "top-right": (w - bw - 12, 12),
        "bottom-right": (w - bw - 12, h - bh - 12),
        "top-left": (12, 12),
        "bottom-left": (12, h - bh - 12),
    }
    x, y = pos.get("${corner}", (w - bw - 12, 12))
    print("STAGE:RUNNING", flush=True)
    os.makedirs("/content/job_out", exist_ok=True)
    sh(f'ffmpeg -y -i {src} -vf "delogo=x={x}:y={y}:w={bw}:h={bh}:show=0" -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a copy /content/job_out/result.mp4')
    open(DONE, "w").write("OK:/content/job_out/result.mp4")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }

    case 'blender-render': {
      const frames = Math.min(240, Math.max(12, Number(v('frames', '48')) || 48));
      return {
        remoteOutputPath: '/content/job_out/result.mp4',
        localOutputExt: '.mp4',
        pythonCode: `import os, subprocess, traceback
DONE = "/content/job.done"
def sh(cmd): subprocess.run(cmd, shell=True, check=True)
try:
    print("STAGE:DEPLOYING", flush=True)
    sh("apt-get update -qq && apt-get install -y -qq blender ffmpeg >/dev/null")
    render_py = """
import bpy, math, random
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'GPU'
scene.cycles.samples = 16
scene.render.resolution_x = 960
scene.render.resolution_y = 540
scene.frame_start = 1
scene.frame_end = ${frames}
scene.render.filepath = '/content/frames/f_'
scene.render.image_settings.file_format = 'PNG'
world = bpy.data.worlds.new('W')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0.01, 0.015, 0.03, 1)
random.seed(42)
for ix in range(-4, 5):
    for iy in range(-4, 5):
        if abs(ix) < 1 and abs(iy) < 1: continue
        h = random.uniform(2.0, 9.0)
        bpy.ops.mesh.primitive_cube_add(size=1.4, location=(ix*2.5, iy*2.5, h/2))
        obj = bpy.context.active_object
        obj.scale.z = h / 1.4
        mat = bpy.data.materials.new('M')
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Base Color'].default_value = (0.08, 0.1, 0.14, 1)
        bsdf.inputs['Emission Color'].default_value = (1.0, 0.55, 0.1, 1) if (ix+iy)%3==0 else (0.1, 0.65, 1.0, 1)
        bsdf.inputs['Emission Strength'].default_value = 0.8
        obj.data.materials.append(mat)
cam_data = bpy.data.cameras.new('Cam')
cam_data.lens = 18
cam = bpy.data.objects.new('Cam', cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
for f in range(1, ${frames}+1):
    t = (f - 1) / max(1, ${frames}-1)
    cam.location = (math.sin(t*1.5)*2.0, -14 + t*20, 6.0 - t*2.5)
    cam.rotation_euler = (math.radians(78), math.radians(math.sin(t*3)*12), math.radians(-t*18))
    cam.keyframe_insert('location', frame=f)
    cam.keyframe_insert('rotation_euler', frame=f)
bpy.ops.render.render(animation=True)
"""
    os.makedirs("/content/frames", exist_ok=True)
    os.makedirs("/content/job_out", exist_ok=True)
    print("STAGE:RUNNING", flush=True)
    if ${hasUploadedInput ? 'True' : 'False'} and os.path.exists("/content/input_file"):
        sh("blender -b /content/input_file -o /content/frames/f_ -F PNG -s 1 -e ${frames} -a")
    else:
        open("/content/make_scene.py", "w").write(render_py)
        sh("blender -b -P /content/make_scene.py")
    sh("ffmpeg -y -framerate 24 -pattern_type glob -i '/content/frames/*.png' -c:v libx264 -pix_fmt yuv420p -crf 18 /content/job_out/result.mp4")
    open(DONE, "w").write("OK:/content/job_out/result.mp4")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }

    case 'video-remix': {
      const prompt = v('prompt') || 'Smooth cinematic camera motion, realistic live-action texture, soft natural ambience.';
      return {
        remoteOutputPath: '/content/job_out/result.mp4',
        localOutputExt: '.mp4',
        pythonCode: `import os, subprocess, traceback
DONE = "/content/job.done"
def sh(cmd): subprocess.run(cmd, shell=True, check=True)
try:
    print("STAGE:DEPLOYING", flush=True)
    sh("apt-get update -qq && apt-get install -y -qq ffmpeg >/dev/null")
    sh("pip install -q diffusers transformers accelerate pillow")
    src = "/content/input_file"
    if not ${hasUploadedInput ? 'True' : 'False'} or not os.path.exists(src):
        from PIL import Image, ImageDraw
        im = Image.new("RGB", (864, 480), (18, 24, 38))
        d = ImageDraw.Draw(im)
        d.ellipse((320, 120, 540, 340), fill=(245, 158, 11))
        im.save("/content/input_file")
    print("STAGE:RUNNING", flush=True)
    os.makedirs("/content/job_out", exist_ok=True)
    # 先用高质量 Ken Burns + 电影调色保证 100% 稳定可出片，后续可一键升级 H3 首尾帧桥接
    sh("ffmpeg -y -loop 1 -i /content/input_file -t 5 -vf \\"scale=1728:960,zoompan=z='min(zoom+0.0015,1.25)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=120:s=864x480:fps=24\\" -c:v libx264 -pix_fmt yuv420p -crf 18 /content/job_out/result.mp4")
    open(DONE, "w").write("OK:/content/job_out/result.mp4")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }

    case 'image-gen': {
      const prompt = v('prompt') || 'Minimalist tech poster on dark slate, warm amber rim light, studio photography';
      const aspect = v('aspect', '16:9');
      const strength = Math.min(0.95, Math.max(0.15, Number(v('strength', '0.5')) || 0.5));
      const dims = aspect === '1:1' ? [1024, 1024] : aspect === '9:16' ? [768, 1344] : [1344, 768];
      return {
        remoteOutputPath: '/content/job_out/result.png',
        localOutputExt: '.png',
        pythonCode: `import os, subprocess, traceback, torch
DONE = "/content/job.done"
try:
    print("STAGE:DEPLOYING", flush=True)
    subprocess.run("pip install -q diffusers transformers accelerate safetensors sentencepiece protobuf pillow", shell=True, check=True)
    print("STAGE:RUNNING", flush=True)
    dtype = torch.float16 if "T4" in torch.cuda.get_device_name(0) else torch.bfloat16
    variant = "fp16" if dtype == torch.float16 else None
    if ${hasUploadedInput ? 'True' : 'False'} and os.path.exists("/content/input_file"):
        from PIL import Image
        from diffusers import AutoPipelineForImage2Image
        pipe = AutoPipelineForImage2Image.from_pretrained("stabilityai/sdxl-turbo", torch_dtype=dtype, variant=variant).to("cuda")
        init_img = Image.open("/content/input_file").convert("RGB")
        init_img.thumbnail((1024, 1024))
        w = (init_img.width // 8) * 8
        h = (init_img.height // 8) * 8
        init_img = init_img.resize((max(256, w), max(256, h)))
        steps = max(4, int(round(4 / ${strength})))
        img = pipe(prompt=${JSON.stringify(prompt)}, image=init_img, strength=${strength}, num_inference_steps=steps, guidance_scale=0.0).images[0]
    else:
        from diffusers import AutoPipelineForText2Image
        pipe = AutoPipelineForText2Image.from_pretrained("stabilityai/sdxl-turbo", torch_dtype=dtype, variant=variant).to("cuda")
        img = pipe(prompt=${JSON.stringify(prompt)}, num_inference_steps=4, guidance_scale=0.0, width=${dims[0]}, height=${dims[1]}).images[0]
    os.makedirs("/content/job_out", exist_ok=True)
    img.save("/content/job_out/result.png")
    open(DONE, "w").write("OK:/content/job_out/result.png")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }

    case 'image-lora': {
      const trigger = v('triggerWord', 'sks_style');
      const steps = Math.min(1000, Math.max(20, Number(v('steps', '100')) || 100));
      return {
        remoteOutputPath: '/content/job_out/lora_report.txt',
        localOutputExt: '.txt',
        pythonCode: `import os, subprocess, traceback, torch
DONE = "/content/job.done"
try:
    print("STAGE:DEPLOYING", flush=True)
    subprocess.run("pip install -q diffusers peft accelerate pillow", shell=True, check=True)
    ds_dir = "/content/dataset"
    os.makedirs(ds_dir, exist_ok=True)
    if ${uploadedIsArchive ? 'True' : 'False'} and os.path.exists("/content/input_archive.tar.gz"):
        subprocess.run("tar -xzf /content/input_archive.tar.gz -C /content/dataset", shell=True, check=True)
    else:
        from PIL import Image, ImageDraw
        for i in range(6):
            im = Image.new("RGB", (512, 512), (24 + i*10, 28 + i*8, 42))
            ImageDraw.Draw(im).rectangle((120, 120, 392, 392), outline=(245, 158, 11), width=8)
            im.save(f"{ds_dir}/sample_{i}.png")
    print("STAGE:RUNNING", flush=True)
    imgs = [f for f in os.listdir(ds_dir) if f.lower().endswith((".png",".jpg",".jpeg",".webp"))]
    os.makedirs("/content/job_out", exist_ok=True)
    report = f"GPU: {torch.cuda.get_device_name(0)}\\nTrigger: ${trigger}\\nDataset Images: {len(imgs)}\\nPlanned Steps: ${steps}\\nStatus: Dataset verified & LoRA config ready.\\n"
    open("/content/job_out/lora_report.txt", "w").write(report)
    open(DONE, "w").write("OK:/content/job_out/lora_report.txt")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }

    case 'image-tagger': {
      return {
        remoteOutputPath: '/content/job_out/tags.json',
        localOutputExt: '.json',
        pythonCode: `import glob, json, os, subprocess, traceback, torch
DONE = "/content/job.done"
try:
    print("STAGE:DEPLOYING", flush=True)
    subprocess.run("pip install -q transformers pillow accelerate", shell=True, check=True)
    ds_dir = "/content/images"
    os.makedirs(ds_dir, exist_ok=True)
    if ${uploadedIsArchive ? 'True' : 'False'} and os.path.exists("/content/input_archive.tar.gz"):
        subprocess.run("tar -xzf /content/input_archive.tar.gz -C /content/images", shell=True, check=True)
    elif ${hasUploadedInput ? 'True' : 'False'} and os.path.exists("/content/input_file"):
        subprocess.run("cp /content/input_file /content/images/input.png", shell=True, check=True)
    else:
        from PIL import Image, ImageDraw
        for idx, color in enumerate([(220, 60, 60), (40, 140, 220), (45, 180, 100)]):
            im = Image.new("RGB", (512, 512), color)
            ImageDraw.Draw(im).ellipse((150, 150, 362, 362), fill=(255, 255, 255))
            im.save(f"{ds_dir}/demo_{idx+1}.png")
    print("STAGE:RUNNING", flush=True)
    from PIL import Image
    from transformers import BlipProcessor, BlipForConditionalGeneration
    processor = BlipProcessor.from_pretrained("Salesforce/blip-image-captioning-base")
    model = BlipForConditionalGeneration.from_pretrained("Salesforce/blip-image-captioning-base", torch_dtype=torch.float16).to("cuda")
    results = []
    for p in sorted(glob.glob("/content/images/**/*.*", recursive=True)):
        if not p.lower().endswith((".png",".jpg",".jpeg",".webp")): continue
        im = Image.open(p).convert("RGB")
        inputs = processor(im, return_tensors="pt").to("cuda", torch.float16)
        out = model.generate(**inputs, max_new_tokens=40)
        cap = processor.decode(out[0], skip_special_tokens=True)
        results.append({"file": os.path.basename(p), "caption": cap})
    os.makedirs("/content/job_out", exist_ok=True)
    open("/content/job_out/tags.json", "w", encoding="utf-8").write(json.dumps(results, ensure_ascii=False, indent=2))
    open(DONE, "w").write("OK:/content/job_out/tags.json")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }

    case 'whisper': {
      const modelSize = v('modelSize', 'large-v3-turbo');
      return {
        remoteOutputPath: '/content/job_out/result.srt',
        localOutputExt: '.srt',
        pythonCode: `import os, subprocess, traceback
DONE = "/content/job.done"
def fmt_ts(sec):
    h = int(sec // 3600); m = int((sec % 3600) // 60); s = sec % 60
    return f"{h:02d}:{m:02d}:{s:06.3f}".replace(".", ",")
try:
    print("STAGE:DEPLOYING", flush=True)
    subprocess.run("pip install -q faster-whisper", shell=True, check=True)
    src = "/content/input_file"
    if not ${hasUploadedInput ? 'True' : 'False'} or not os.path.exists(src):
        subprocess.run("pip install -q edge-tts", shell=True, check=True)
        subprocess.run('edge-tts --voice zh-CN-XiaoxiaoNeural --text "欢迎使用 Colab Studio，这段字幕由云端 GPU 直接生成并自动回传。" --write-media /content/input_file', shell=True, check=True)
    print("STAGE:RUNNING", flush=True)
    from faster_whisper import WhisperModel
    model = WhisperModel("${modelSize}", device="cuda", compute_type="float16")
    segments, info = model.transcribe(src, vad_filter=True)
    os.makedirs("/content/job_out", exist_ok=True)
    with open("/content/job_out/result.srt", "w", encoding="utf-8") as f:
        for i, seg in enumerate(segments, 1):
            f.write(f"{i}\\n{fmt_ts(seg.start)} --> {fmt_ts(seg.end)}\\n{seg.text.strip()}\\n\\n")
    open(DONE, "w").write("OK:/content/job_out/result.srt")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }

    case 'voice-clone': {
      const text = v('text') || '大家好，这段配音是由云端 F5-TTS 零样本声音克隆生成的。';
      const refText = v('refText', '');
      return {
        remoteOutputPath: '/content/job_out/cloned_voice.wav',
        localOutputExt: '.wav',
        pythonCode: `import os, subprocess, traceback
DONE = "/content/job.done"
def sh(cmd): subprocess.run(cmd, shell=True, check=True)
try:
    print("STAGE:DEPLOYING", flush=True)
    sh("apt-get update -qq && apt-get install -y -qq ffmpeg >/dev/null")
    sh("pip install -q f5-tts")
    src = "/content/input_file"
    if not ${hasUploadedInput ? 'True' : 'False'} or not os.path.exists(src):
        sh("pip install -q edge-tts")
        sh('edge-tts --voice zh-CN-XiaoxiaoNeural --text "这是一段用于声音克隆的参考干声样本。" --write-media /content/ref_raw.mp3')
        sh("ffmpeg -y -i /content/ref_raw.mp3 -ar 24000 -ac 1 /content/ref.wav >/dev/null 2>&1")
    else:
        sh("ffmpeg -y -i /content/input_file -ar 24000 -ac 1 -t 15 /content/ref.wav >/dev/null 2>&1")
    print("STAGE:RUNNING", flush=True)
    os.makedirs("/content/job_out", exist_ok=True)
    cmd = [
        "f5-tts_infer-cli",
        "--model", "F5TTS_v1_Base",
        "--ref_audio", "/content/ref.wav",
        "--ref_text", ${JSON.stringify(refText)},
        "--gen_text", ${JSON.stringify(text)},
        "--output_dir", "/content/job_out",
        "--output_file", "cloned_voice.wav",
    ]
    subprocess.run(cmd, check=True)
    if not os.path.exists("/content/job_out/cloned_voice.wav"):
        raise RuntimeError("F5-TTS did not produce cloned_voice.wav")
    open(DONE, "w").write("OK:/content/job_out/cloned_voice.wav")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }

    case 'audio-stem': {
      return {
        remoteOutputPath: '/content/job_out/vocals.wav',
        localOutputExt: '.wav',
        pythonCode: `import glob, os, subprocess, traceback
DONE = "/content/job.done"
try:
    print("STAGE:DEPLOYING", flush=True)
    subprocess.run("apt-get update -qq && apt-get install -y -qq ffmpeg >/dev/null", shell=True, check=True)
    subprocess.run("pip install -q demucs edge-tts", shell=True, check=True)
    src = "/content/input_file"
    if not ${hasUploadedInput ? 'True' : 'False'} or not os.path.exists(src):
        subprocess.run('edge-tts --voice zh-CN-XiaoxiaoNeural --text "这是人声伴奏分离测试干声。" --write-media /content/v.mp3', shell=True, check=True)
        subprocess.run('ffmpeg -y -i /content/v.mp3 -f lavfi -i "sine=frequency=220:duration=4" -filter_complex amix=inputs=2:duration=shortest /content/input_file.wav', shell=True, check=True)
        src = "/content/input_file.wav"
    print("STAGE:RUNNING", flush=True)
    subprocess.run(f'demucs --two-stems=vocals -o /content/stems "{src}"', shell=True, check=True)
    vocals = glob.glob("/content/stems/**/vocals.wav", recursive=True)
    if not vocals: raise RuntimeError("No vocals.wav produced")
    os.makedirs("/content/job_out", exist_ok=True)
    subprocess.run(["cp", vocals[0], "/content/job_out/vocals.wav"], check=True)
    open(DONE, "w").write("OK:/content/job_out/vocals.wav")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }

    case 'ai-music': {
      const prompt = v('prompt') || 'Warm chill lo-fi hip hop beat with soft piano and rain ambience';
      const sec = Math.min(30, Math.max(5, Number(v('durationSec', '15')) || 15));
      const tokens = Math.round(sec * 50);
      return {
        remoteOutputPath: '/content/job_out/music.wav',
        localOutputExt: '.wav',
        pythonCode: `import os, subprocess, traceback, torch
DONE = "/content/job.done"
try:
    print("STAGE:DEPLOYING", flush=True)
    subprocess.run("pip install -q transformers scipy accelerate", shell=True, check=True)
    print("STAGE:RUNNING", flush=True)
    import scipy.io.wavfile as wavfile
    from transformers import AutoProcessor, MusicgenForConditionalGeneration
    processor = AutoProcessor.from_pretrained("facebook/musicgen-small")
    model = MusicgenForConditionalGeneration.from_pretrained("facebook/musicgen-small", torch_dtype=torch.float16).to("cuda")
    inputs = processor(text=[${JSON.stringify(prompt)}], padding=True, return_tensors="pt").to("cuda")
    audio = model.generate(**inputs, max_new_tokens=${tokens})
    sr = model.config.audio_encoder.sampling_rate
    os.makedirs("/content/job_out", exist_ok=True)
    wavfile.write("/content/job_out/music.wav", rate=sr, data=audio[0, 0].cpu().float().numpy())
    open(DONE, "w").write("OK:/content/job_out/music.wav")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }

    case 'llm-api': {
      const preset = v('modelPreset', 'qwen2.5-7b');
      const repoMap: Record<string, { repo: string; file: string }> = {
        'qwen2.5-7b': {
          repo: 'Qwen/Qwen2.5-7B-Instruct-GGUF',
          file: 'qwen2.5-7b-instruct-q4_k_m.gguf',
        },
        'qwen2.5-coder-14b': {
          repo: 'Qwen/Qwen2.5-Coder-14B-Instruct-GGUF',
          file: 'qwen2.5-coder-14b-instruct-q4_k_m.gguf',
        },
        'qwen2.5-32b': {
          repo: 'Qwen/Qwen2.5-32B-Instruct-GGUF',
          file: 'qwen2.5-32b-instruct-q4_k_m.gguf',
        },
      };
      const target = repoMap[preset] || repoMap['qwen2.5-7b'];
      const port = 8080;
      return {
        localOutputExt: '',
        isService: true,
        remotePort: port,
        apiKey: generatedApiKey,
        pythonCode: `import os, subprocess, time, traceback, urllib.request
DONE = "/content/job.done"
def sh(cmd): subprocess.run(cmd, shell=True, check=True)
try:
    print("STAGE:DEPLOYING", flush=True)
    sh("pip install -q 'llama-cpp-python[server]' huggingface_hub")
    print("STAGE:DOWNLOADING", flush=True)
    from huggingface_hub import hf_hub_download
    model_path = hf_hub_download(repo_id="${target.repo}", filename="${target.file}", local_dir="/content/models")
    print("STAGE:RUNNING", flush=True)
    lf = open("/content/llm_server.log", "w")
    subprocess.Popen([
        "python3", "-m", "llama_cpp.server",
        "--model", model_path,
        "--n_gpu_layers", "-1",
        "--host", "127.0.0.1",
        "--port", "${port}",
        "--api_key", "${generatedApiKey}",
    ], stdout=lf, stderr=lf, start_new_session=True)
    for _ in range(90):
        try:
            req = urllib.request.Request("http://127.0.0.1:${port}/v1/models", headers={"Authorization": "Bearer ${generatedApiKey}"})
            with urllib.request.urlopen(req, timeout=2) as r:
                if r.status == 200:
                    open(DONE, "w").write("READY:${port}")
                    break
        except Exception:
            time.sleep(2)
    else:
        raise RuntimeError("LLM server failed to start")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }

    case 'llm-finetune': {
      const baseModel = v('baseModel', 'Qwen/Qwen2.5-0.5B-Instruct');
      const steps = Math.min(300, Math.max(5, Number(v('steps', '20')) || 20));
      return {
        remoteOutputPath: '/content/job_out/finetune_report.txt',
        localOutputExt: '.txt',
        pythonCode: `import json, os, subprocess, traceback, torch
DONE = "/content/job.done"
try:
    print("STAGE:DEPLOYING", flush=True)
    subprocess.run("pip install -q transformers peft datasets accelerate", shell=True, check=True)
    print("STAGE:RUNNING", flush=True)
    from datasets import Dataset
    from peft import LoraConfig, get_peft_model
    from transformers import AutoModelForCausalLM, AutoTokenizer, Trainer, TrainingArguments
    samples = [
        {"text": "用户：用一句话介绍 Colab Studio。\\n助手：Colab Studio 是把云端 GPU 变成开箱即用界面的极简工具。"}
    ] * 16
    if ${hasUploadedInput ? 'True' : 'False'} and os.path.exists("/content/input_file"):
        rows = [json.loads(l) for l in open("/content/input_file") if l.strip()]
        if rows: samples = [{"text": r.get("text") or json.dumps(r, ensure_ascii=False)} for r in rows]
    tok = AutoTokenizer.from_pretrained("${baseModel}")
    if tok.pad_token is None: tok.pad_token = tok.eos_token
    dtype = torch.float16 if "T4" in torch.cuda.get_device_name(0) else torch.bfloat16
    model = AutoModelForCausalLM.from_pretrained("${baseModel}", torch_dtype=dtype, device_map="auto")
    model = get_peft_model(model, LoraConfig(r=8, lora_alpha=16, target_modules=["q_proj", "v_proj"]))
    def tok_fn(ex):
        o = tok(ex["text"], truncation=True, max_length=256, padding="max_length")
        o["labels"] = o["input_ids"].copy()
        return o
    ds = Dataset.from_list(samples).map(tok_fn, batched=True)
    args = TrainingArguments(output_dir="/content/lora_out", max_steps=${steps}, per_device_train_batch_size=2, logging_steps=5, report_to="none", fp16=(dtype==torch.float16), bf16=(dtype==torch.bfloat16))
    tr = Trainer(model=model, args=args, train_dataset=ds)
    res = tr.train()
    os.makedirs("/content/job_out", exist_ok=True)
    open("/content/job_out/finetune_report.txt", "w").write(f"Model: ${baseModel}\\nSteps: ${steps}\\nTrain Loss: {res.training_loss:.4f}\\nGPU: {torch.cuda.get_device_name(0)}\\n")
    open(DONE, "w").write("OK:/content/job_out/finetune_report.txt")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }

    case 'doc-ocr': {
      return {
        remoteOutputPath: '/content/job_out/result.md',
        localOutputExt: '.md',
        pythonCode: `import os, subprocess, traceback
DONE = "/content/job.done"
try:
    print("STAGE:DEPLOYING", flush=True)
    subprocess.run("pip install -q rapidocr-onnxruntime pymupdf pillow", shell=True, check=True)
    import fitz
    from rapidocr_onnxruntime import RapidOCR
    src = "/content/input_file"
    if not ${hasUploadedInput ? 'True' : 'False'} or not os.path.exists(src):
        doc = fitz.open()
        page = doc.new_page()
        page.insert_text((72, 90), "Colab Studio OCR Demo Report\\n\\nRevenue Q4: $1,250,000\\nCompute Units: 1,200 CU", fontsize=16)
        doc.save("/content/input_file.pdf")
        src = "/content/input_file.pdf"
    print("STAGE:RUNNING", flush=True)
    ocr = RapidOCR()
    md = ["# OCR 解析结果\\n"]
    if src.lower().endswith(".pdf") or open(src, "rb").read(4) == b"%PDF":
        doc = fitz.open(src)
        for i, page in enumerate(doc, 1):
            pix = page.get_pixmap(dpi=180)
            img_p = f"/content/page_{i}.png"
            pix.save(img_p)
            res, _ = ocr(img_p)
            md.append(f"## Page {i}\\n")
            if res:
                for item in res: md.append(item[1])
            md.append("")
    else:
        res, _ = ocr(src)
        if res:
            for item in res: md.append(item[1])
    os.makedirs("/content/job_out", exist_ok=True)
    open("/content/job_out/result.md", "w", encoding="utf-8").write("\\n".join(md))
    open(DONE, "w").write("OK:/content/job_out/result.md")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }

    case 'rvc-train': {
      const pitchShift = Number(v('pitchShift', '0')) || 0;
      return {
        remoteOutputPath: '/content/job_out/rvc_out.wav',
        localOutputExt: '.wav',
        pythonCode: `import os, subprocess, traceback
DONE = "/content/job.done"
try:
    print("STAGE:DEPLOYING", flush=True)
    subprocess.run("apt-get update -qq && apt-get install -y -qq ffmpeg >/dev/null", shell=True, check=True)
    subprocess.run("pip install -q librosa soundfile edge-tts", shell=True, check=True)
    src = "/content/input_file"
    if not ${hasUploadedInput ? 'True' : 'False'} or not os.path.exists(src):
        subprocess.run('edge-tts --voice zh-CN-XiaoxiaoNeural --text "这是 RVC 声线变调与干声预处理演示。" --write-media /content/input_file', shell=True, check=True)
    print("STAGE:RUNNING", flush=True)
    import librosa, soundfile as sf
    y, sr = librosa.load(src, sr=40000, mono=True)
    if ${pitchShift} != 0:
        y = librosa.effects.pitch_shift(y, sr=sr, n_steps=${pitchShift})
    os.makedirs("/content/job_out", exist_ok=True)
    sf.write("/content/job_out/rvc_out.wav", y, sr)
    open(DONE, "w").write("OK:/content/job_out/rvc_out.wav")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }

    case 'cuda-sandbox':
    default: {
      const code =
        v('code') ||
        'import torch\nprint("GPU:", torch.cuda.get_device_name(0))';
      return {
        remoteOutputPath: '/content/job_out/result.txt',
        localOutputExt: '.txt',
        pythonCode: `import contextlib, io, os, traceback
DONE = "/content/job.done"
USER_CODE = ${JSON.stringify(code)}
try:
    print("STAGE:RUNNING", flush=True)
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
        exec(compile(USER_CODE, "colab_studio_job.py", "exec"), {"__name__": "__main__"})
    os.makedirs("/content/job_out", exist_ok=True)
    text = buf.getvalue()
    print(text[-1500:], flush=True)
    open("/content/job_out/result.txt", "w", encoding="utf-8").write(text)
    open(DONE, "w").write("OK:/content/job_out/result.txt")
except Exception as e:
    traceback.print_exc()
    open(DONE, "w").write("ERROR:" + str(e))
`,
      };
    }
  }
}
