
import subprocess, time, os
from playwright.sync_api import sync_playwright
root="/workspace/pedro-os-desktop"
os.makedirs(root+"/screens", exist_ok=True)
srv=subprocess.Popen(["./node_modules/.bin/vite","preview","--port","4173","--strictPort","--host","127.0.0.1"], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1.2)
    with sync_playwright() as p:
        b=p.chromium.launch(headless=True, executable_path="/usr/bin/google-chrome")
        page=b.new_page(viewport={"width":1366,"height":768}, timezone_id="Asia/Kolkata", locale="en-US")
        errors=[]
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type=="error" else None)
        shots=[
            ("home","home",""),
            ("learning","learning",""),
            ("games","games",""),
            ("ai","ai",""),
            ("ai-signin","ai","signin"),
            ("photos","photos",""),
        ]
        for name, sec, ped in shots:
            q=f"section={sec}" + (f"&pedbot={ped}" if ped else "")
            page.goto(f"http://127.0.0.1:4173/?{q}", wait_until="networkidle")
            page.wait_for_timeout(1600 if sec=="home" else 700)
            page.screenshot(path=f"{root}/screens/{name}.png")
            info=page.evaluate("""() => ({
              topbar: !!document.querySelector('.top-bar'),
              clock: document.querySelector('.home-clock')?.textContent || null,
              greeting: document.querySelector('.home-greeting h1')?.textContent || null,
              title: document.querySelector('.window-title')?.textContent || null,
              notice: document.querySelector('.pedbot-notice strong')?.textContent || null,
              power: !!document.querySelector('.dock-power'),
              bg: getComputedStyle(document.querySelector('.wallpaper-layer')).backgroundImage.slice(0,90),
              img: document.querySelector('.wallpaper-img')?.getAttribute('src')
            })""")
            print(name, info)
        page.goto("http://127.0.0.1:4173/?section=home", wait_until="networkidle")
        page.locator(".dock-power").click()
        page.wait_for_timeout(300)
        page.screenshot(path=f"{root}/screens/power-menu.png")
        print("menu", page.locator(".power-menu").inner_text())
        print("errors", errors)
        b.close()
finally:
    srv.terminate(); srv.wait()
