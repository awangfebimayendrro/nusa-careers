export function transcript() {
  let output = "",
    pending = null;
  const turns = [];
  function commit() {
    if (pending?.answer.trim() && pending.index >= 0)
      turns.push({
        question: pending.question.trim().slice(0, 2000) || "Klarifikasi",
        answer: pending.answer.trim().slice(0, 4000),
      });
    pending = null;
  }
  return {
    turns,
    commit,
    model(text) {
      output += text;
      return output;
    },
    candidate(text) {
      if (!pending) return "";
      pending.answer += text;
      return pending.answer;
    },
    listen(index) {
      commit();
      pending = { index, question: output, answer: "" };
      output = "";
    },
  };
}
