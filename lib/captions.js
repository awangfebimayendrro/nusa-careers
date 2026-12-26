export function bindCaptions($) {
  const cc = $("cc"),
    ai = $("caption");
  const panel = document.createElement("div");
  panel.id = "candidate-caption";
  panel.style.cssText =
    "max-height:9em;overflow:auto;overflow-wrap:anywhere;margin:8px 0 14px";
  const title = document.createElement("b");
  title.textContent = "Jawaban Anda · ";
  const text = document.createElement("span");
  text.setAttribute("aria-live", "polite");
  panel.append(title, text);
  ai.after(panel);
  function sync() {
    ai.hidden = !cc.checked;
    panel.hidden = !cc.checked || !text.textContent;
  }
  cc.onchange = sync;
  sync();
  return (answer, listening) => {
    if (!answer) return;
    if (listening) $("speaker").textContent = "Anda sedang berbicara";
    text.textContent = answer;
    sync();
    panel.scrollTop = panel.scrollHeight;
  };
}
