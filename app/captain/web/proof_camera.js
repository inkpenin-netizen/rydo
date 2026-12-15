(() => {
  let active = false;
  window.captainCapturePackagePhoto = function () {
    if (active) return Promise.resolve(null);
    active = true;
    return new Promise((resolve) => {
      let stream, image, finished = false;
      const previousFocus = document.activeElement;
      const dialog = document.createElement('dialog');
      dialog.setAttribute('aria-label', 'Take package photo');
      dialog.style.cssText = 'box-sizing:border-box;width:min(94vw,560px);max-height:94dvh;border:0;border-radius:24px;padding:24px;background:#f2fbfc;color:#143450;font-family:Arial,sans-serif;box-shadow:0 24px 80px #0006;overflow:auto';
      const title = document.createElement('h2');
      title.textContent = 'Take package photo';
      const status = document.createElement('p');
      status.setAttribute('role', 'status');
      status.textContent = 'Allow camera access to see a live preview.';
      const video = document.createElement('video');
      video.autoplay = true; video.muted = true; video.playsInline = true;
      video.style.cssText = 'display:block;width:100%;max-height:55dvh;object-fit:contain;background:#10263b;border-radius:16px';
      const preview = document.createElement('img');
      preview.alt = 'Captured package photo';
      preview.style.cssText = video.style.cssText;
      preview.hidden = true; preview.style.display = 'none';
      const controls = document.createElement('div');
      controls.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;margin-top:20px';
      const button = (label, action) => {
        const el = document.createElement('button');
        el.type = 'button'; el.textContent = label;
        el.style.cssText = 'flex:1;padding:14px 18px;border:0;border-radius:12px;background:#024386;color:white;font-size:16px;cursor:pointer;min-width:100px';
        el.addEventListener('click', action); controls.append(el); return el;
      };
      const stop = () => { stream?.getTracks().forEach(track => track.stop()); video.srcObject = null; };
      const finish = value => {
        if (finished) return;
        finished = true; stop(); active = false;
        window.removeEventListener('pagehide', cancel);
        document.removeEventListener('visibilitychange', hidden);
        dialog.close(); dialog.remove(); previousFocus?.focus(); resolve(value);
      };
      const cancel = () => finish(null);
      const hidden = () => { if (document.hidden) cancel(); };
      button('Cancel', cancel);
      const capture = button('Capture photo', () => {
        if (!video.videoWidth || !video.videoHeight) return;
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 1024 / Math.max(video.videoWidth, video.videoHeight));
        canvas.width = Math.round(video.videoWidth * scale); canvas.height = Math.round(video.videoHeight * scale);
        canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
        image = canvas.toDataURL('image/jpeg', .65);
        if (image.length > 466000) image = canvas.toDataURL('image/jpeg', .4);
        if (image.length > 466000) { status.textContent = 'Photo is too large. Move closer to the package and try again.'; return; }
        preview.src = image; preview.style.display = 'block'; video.style.display = 'none';
        capture.hidden = true; retake.hidden = false; use.hidden = false;
        status.textContent = 'Check the photo is clear, then choose Use photo.';
      });
      capture.disabled = true;
      const retake = button('Retake', () => {
        image = null; preview.removeAttribute('src'); preview.style.display = 'none'; video.style.display = 'block';
        capture.hidden = false; retake.hidden = true; use.hidden = true;
        status.textContent = 'Keep the full package visible and capture a clear photo.';
      });
      const use = button('Use photo', () => { if (image) finish(image); });
      retake.hidden = true; use.hidden = true;
      dialog.append(title, status, video, preview, controls);
      dialog.addEventListener('cancel', event => { event.preventDefault(); cancel(); });
      window.addEventListener('pagehide', cancel);
      document.addEventListener('visibilitychange', hidden);
      document.body.append(dialog); dialog.showModal();
      (async () => {
        try {
          if (!navigator.mediaDevices?.getUserMedia) throw {name:'UnsupportedCamera'};
          const camera = await navigator.mediaDevices.getUserMedia({audio:false, video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}}});
          if (finished) { camera.getTracks().forEach(track => track.stop()); return; }
          stream = camera; video.srcObject = camera;
          await video.play();
          if (finished) return;
          capture.disabled = false;
          status.textContent = 'Keep the full package visible and capture a clear photo.';
        } catch (error) {
          if (finished) return;
          stop(); video.style.display = 'none'; capture.hidden = true;
          status.textContent = error.name === 'NotAllowedError'
            ? 'Camera access was denied. Allow camera access in your browser, then try again.'
            : error.name === 'NotFoundError' ? 'No camera found. Connect a webcam or use your phone.'
            : error.name === 'NotReadableError' ? 'The camera is busy. Close other camera apps and try again.'
            : 'Camera is unavailable. Open this app on HTTPS or localhost with a supported camera.';
        }
      })();
    });
  };
})();
