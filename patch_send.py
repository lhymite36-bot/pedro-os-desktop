
from pathlib import Path
p = Path("/workspace/pedro-os-desktop/src/components/AiWindow.tsx")
s = p.read_text()
start = s.find("  const sendPedBot = async (prompt: string) => {")
end = s.find("    setStreaming(true);", start)
if start < 0 or end < 0:
    raise SystemExit(f"markers {start} {end}")
new = '''  const sendPedBot = async (prompt: string) => {
    const userMsg: ChatMessage = {
      id: "u-" + Date.now(),
      role: "user",
      text: prompt,
      timestamp: formatNow(),
    };
    const botId = "a-" + (Date.now() + 1);
    const botPlaceholder: ChatMessage = {
      id: botId,
      role: "assistant",
      text: "",
      timestamp: formatNow(),
    };
    const posted = [...historyRef.current, userMsg, botPlaceholder];
    onUpdateHistory(posted);
    setInput("");

    let status = await pedbotStatus();
    const sendDeadline = Date.now() + 8000;
    while ((!status.running || status.needsSignIn) && Date.now() < sendDeadline) {
      await new Promise((r) => setTimeout(r, 1000));
      status = await pedbotStatus();
    }
    setPedStatus(status);
    if (!status.running || status.needsSignIn) {
      const why = !status.running
        ? "Ped Bot isn't running. Open Ped Bot, then send again."
        : "Ped Bot is not signed in. Open Ped Bot and sign in, then send again.";
      setNotice(!status.running ? "offline" : "signin");
      onUpdateHistory(posted.map((m) => (m.id === botId ? { ...m, text: why } : m)));
      return;
    }
    setNotice(null);

    const nextHistory = posted;
'''
s = s[:start] + new + s[end:]
p.write_text(s)
print("patched send")
