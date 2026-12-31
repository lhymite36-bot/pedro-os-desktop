
import subprocess, time, os
from playwright.sync_api import sync_playwright

root="/workspace/pedro-os-desktop"
os.makedirs(root+"/screens",exist_ok=True)
srv=subprocess.Popen(["./node_modules/.bin/vite","preview","--port","4173","--strictPort","--host","127.0.0.1"],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 time.sleep(1.3)
 with sync_playwright() as p:
  b=p.chromium.launch(headless=True,executable_path="/usr/bin/google-chrome")
  page=b.new_page(viewport={"width":1280,"height":720},timezone_id="Asia/Kolkata",locale="en-US")
  errors=[]
  page.on("pageerror",lambda e:errors.append(str(e)))
  page.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
  for sec in ["home","learning","games","ai","photos"]:
   page.goto(f"http://127.0.0.1:4173/?section={sec}",wait_until="networkidle")
   page.wait_for_timeout(1750 if sec=="home" else 750)
   page.screenshot(path=f"{root}/screens/{sec}.png")
   print(sec,page.evaluate("""() => {
    const r=s=>{const e=document.querySelector(s); if(!e)return null; const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height].map(Math.round)};
    return {window:r('.glass-window'),dock:r('.dock'),icon:r('.dock-icon-tile'),active:document.querySelectorAll('.dock-item--active').length,greeting:document.querySelector('.home-greeting')?.innerText};
   }"""))
  for h in [8,14,21]:
   await_dummy=None
  for h in [8,14,21]:
   pg=b.new_page(timezone_id="Asia/Kolkata")
   pg.clock.set_fixed_time(f"2026-12-31T{h:02d}:00:00+05:30")
   pg.goto("http://127.0.0.1:4173/?section=home",wait_until="networkidle")
   print("greeting",h,pg.locator(".home-greeting").inner_text().replace("\n"," / "))
   pg.close()
  page.goto("http://127.0.0.1:4173/?section=home",wait_until="networkidle")
  page.locator(".dock-item").first.hover()
  page.wait_for_timeout(350)
  print("hover",page.locator(".dock-item").first.evaluate("e=>getComputedStyle(e).transform"))
  page.locator(".dock-item").first.click()
  page.wait_for_timeout(450)
  page.keyboard.press("Escape")
  page.wait_for_timeout(200)
  print("escape home",page.locator(".home-greeting").count())
  page.get_by_role("button",name="Power & Settings").click()
  page.get_by_role("button",name="Settings", exact=True).click()
  page.locator("input[type=checkbox]").first.check()
  print("reduced animation",page.locator(".wallpaper-img").evaluate("e=>getComputedStyle(e).animationName"))
  print("errors",errors)
  b.close()
finally:
 srv.terminate()
 srv.wait()
