(() => {
  const catalog = window.SIGN_CATALOG || [];
  const bank = (window.QUESTION_BANK = window.QUESTION_BANK || []);
  const GROUPS = {
    A: "Indicatoare de avertizare",
    B: "Indicatoare de prioritate",
    C: "Indicatoare de interzicere sau restricție",
    D: "Indicatoare de obligare",
    F: "Indicatoare de orientare",
    G: "Indicatoare de informare",
    T: "Indicatoare de informare turistică",
    P: "Panouri adiționale",
    K: "Indicatoare kilometrice și hectometrice"
  };

  const NEAR = [
    ["A01", "A02", "A03", "A04"],
    ["A07", "A08"],
    ["A09", "A10", "A11"],
    ["A17", "A18"],
    ["A25", "A26"],
    ["A35", "A36", "A37", "A38", "A34"],
    ["A41", "A42", "A43"],
    ["A49", "A50", "A51", "A52"],
    ["A46-47", "A48"],
    ["C03", "C14", "C15"],
    ["C16", "C17", "C18", "C22"],
    ["C19", "C20", "C21", "C18"],
    ["C24", "C25", "C26"],
    ["C27", "C28", "C37"],
    ["C38", "C39", "C40", "C41"],
    ["C42", "C43", "C44", "C45"],
    ["C46", "C47", "C48"],
    ["D04-R", "D05-R", "D06", "D02-R"],
    ["D08", "D10", "D11", "D19"],
    ["D13(40)", "D14(40)", "G66", "C29 (50)"],
    ["F23", "F24", "F22"],
    ["F46", "F47", "F48"],
    ["F39", "F40", "F41", "F42"],
    ["G06", "G07", "G17", "G18"],
    ["G12", "G13", "G01"],
    ["G14", "G15", "G16"],
    ["G34", "G35", "G36"],
    ["G40", "G41", "G66", "C44"],
    ["G42", "G43", "A14"],
    ["P09", "P10", "P11", "P12"],
    ["P04", "P08", "P09"],
    ["P30", "P31", "P32"]
  ];

  const shuffle = (list) => {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  const entries = catalog.map(([code, f, family, name, note, mode]) => ({ code, f, family, name, note, mode: mode || "n", letter: code[0] }));

  const distractors = (entry) => {
    const picked = [];
    const add = (list) => {
      shuffle(list).forEach((other) => {
        if (picked.length < 3 && other.name !== entry.name && !picked.includes(other.name)) picked.push(other.name);
      });
    };
    const near = NEAR.filter((group) => group.includes(entry.code)).flat();
    add(entries.filter((other) => near.includes(other.code)));
    add(entries.filter((other) => other.letter === entry.letter && other.family === entry.family));
    add(entries.filter((other) => other.letter === entry.letter));
    add(entries);
    return picked;
  };

  entries.forEach((entry) => {
    if (entry.mode === "x") return;
    const id = `si${entry.code.replace(/[^A-Za-z0-9]/g, "")}`;
    const group = GROUPS[entry.letter];
    if (entry.mode === "c") {
      const others = shuffle(Object.values(GROUPS).filter((label) => label !== group)).slice(0, 3);
      bank.push({
        id,
        c: "signs",
        f: entry.f,
        sign: entry.code,
        q: "Din ce categorie face parte indicatorul din imagine?",
        a: [group, ...others],
        e: `„${entry.name}” face parte din categoria „${group}”. ${entry.note}`
      });
      return;
    }
    bank.push({
      id,
      c: "signs",
      f: entry.f,
      sign: entry.code,
      q: entry.letter === "P" ? "Ce semnificație are panoul adițional din imagine?" : "Ce semnificație are indicatorul din imagine?",
      a: [entry.name, ...distractors(entry)],
      e: `Semnificația corectă este „${entry.name}”. ${entry.note}`
    });
  });
})();
