// The roster. All characters are fictional adults.
export const CAST = [
  { id: "vivian", name: "Vivian", zh: "薇薇", age: 23, line: "Boba. Doesn't do small talk", tier: "NYU", ready: true, moods: ["charmed", "offended"] },
  { id: "mei", name: "Mei", zh: "小美", age: 24, line: "Hot pot. Orders the whole menu", tier: "NYU" },
  { id: "jiahui", name: "Jiahui", zh: "佳慧", age: 23, line: "The Den, Fridays. Good luck", tier: "alpha Kappa Dumpling" },
  { id: "xinyi", name: "Xinyi", zh: "心怡", age: 23, line: "Moving to SF. One last milk tea", tier: "alpha Kappa Dumpling" },
  { id: "zhao", name: "Ms. Zhao", zh: "赵姐", age: 45, line: "Owns the building you're in", tier: "Sugar mommy" },
  { id: "lin", name: "Chairwoman Lin", zh: "林总", age: 52, line: "Flew in from Shanghai to judge you", tier: "Sugar mommy" },
];

export const personById = (id) => CAST.find((p) => p.id === id) || null;

export function portrait(person, mood) {
  return person.moods?.includes(mood) ? `/cast/${person.id}-${mood}.jpg` : `/cast/${person.id}.jpg`;
}

/** The guy who keeps taking them. status[i] is what he's doing i steps in; the last one means she's gone. */
export const RIVAL = {
  name: "Kevin",
  height: "6'3\"",
  job: "James Street offer",
  img: "/cast/kevin.webp",
  status: ["Kevin's across the room", "Kevin looked up", "Kevin's walking over", "Kevin's right behind her", "Kevin's here"],
  leaving: { zh: "等一下，我朋友叫我。", en: "Hold on, my friend's calling me." },
};

export const SCENES = {
  gone: { src: "/cast/gone.jpg", alt: "Vivian walking off with Kevin toward his car" },
  soondubu: { src: "/cast/soondubu.jpg", alt: "Your four friends across the table, trying not to laugh, with tofu stew bubbling" },
};
