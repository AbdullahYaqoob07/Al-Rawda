import type { Story } from "@/lib/types";

/**
 * Sample child-friendly retellings for the demo. Each carries its surah/verse
 * reference. In the real pilot every story is approved by the instructor
 * before scheduling; these are fixture content.
 */
export type StoryContent = Omit<Story, "id" | "cohortId" | "date" | "status" | "updatedAt">;

export const STORY_CONTENT: Record<string, StoryContent> = {
  nuh: {
    slug: "nuh-and-the-ark",
    title: "Nuh builds the ark",
    paragraphs: [
      "Prophet Nuh (peace be upon him) called his people to worship Allah alone for a very long time. He spoke to them kindly, by day and by night, but most of them turned away and laughed.",
      "Allah told Nuh to build a great ship. Nuh worked with wood and nails while people walked past and mocked him. He kept building patiently, because he trusted Allah’s promise.",
      "When the water came, Nuh brought the believers on board, together with a pair of each kind of animal. The ship sailed on waves like mountains, and Nuh said, “In the name of Allah it sails and it stops.”",
      "At last the rain stopped, the earth swallowed the water, and the ship came to rest on Mount Judi. The believers stepped out safely to begin again.",
    ],
    keyWords: [
      { ar: "سَفِينَةٌ", en: "ship" },
      { ar: "صَبْرٌ", en: "patience" },
    ],
    question: "Nuh kept building even when people laughed. When have you kept going with something good?",
    reference: "Surah Hud 11:36–44",
    narration: null,
  },
  musa1: {
    slug: "musa-the-basket-on-the-river",
    title: "The basket on the river",
    series: { id: "musa", name: "The story of Musa", part: 1 },
    paragraphs: [
      "Long ago in Egypt, a cruel Pharaoh ruled the land. When baby Musa was born, his mother was afraid for him.",
      "Allah inspired her: feed your baby, and when you fear for him, place him in the river. Do not be afraid and do not be sad. We will return him to you.",
      "She laid Musa in a little basket and set it on the water. His sister followed along the bank, watching quietly. The river carried the basket all the way to Pharaoh’s palace, where Pharaoh’s wife lifted him out and loved him at once.",
      "Baby Musa would not drink from any nurse. His sister stepped forward: “Shall I show you a family who will care for him?” And so Musa was returned to his own mother, just as Allah had promised.",
    ],
    keyWords: [
      { ar: "نَهْرٌ", en: "river" },
      { ar: "أُمٌّ", en: "mother" },
    ],
    question: "Musa’s sister was brave and clever. What did she do to help?",
    reference: "Surah Al-Qasas 28:7–13",
    narration: null,
  },
  musa2: {
    slug: "musa-the-fire-on-the-mountain",
    title: "The fire on the mountain",
    series: { id: "musa", name: "The story of Musa", part: 2 },
    paragraphs: [
      "Years later, Musa was travelling with his family through the desert on a cold, dark night. In the distance he saw a fire on the side of a mountain.",
      "“Wait here,” he told his family. “Perhaps I can bring you a burning stick to keep warm, or find someone to guide us.”",
      "When he came near, a voice called to him: “O Musa, I am your Lord.” Allah spoke to Musa and chose him as a messenger.",
      "Allah told Musa to throw down his staff, and it moved like a snake. Musa was afraid, but Allah said, “Pick it up and do not fear.” Musa asked Allah to let his brother Harun help him, and Allah answered his prayer.",
    ],
    keyWords: [
      { ar: "نَارٌ", en: "fire" },
      { ar: "جَبَلٌ", en: "mountain" },
    ],
    question: "Musa asked for his brother’s help with a big job. Who helps you with hard things?",
    reference: "Surah Ta-Ha 20:9–36",
    narration: null,
  },
  musa3: {
    slug: "musa-the-path-through-the-sea",
    title: "The path through the sea",
    series: { id: "musa", name: "The story of Musa", part: 3 },
    paragraphs: [
      "Musa led the Children of Israel out of Egypt at night. In the morning, Pharaoh and his army chased after them.",
      "They reached the edge of the sea. With the water in front and the army behind, some people cried, “We will be caught!”",
      "Musa answered calmly: “No! My Lord is with me, and He will guide me.” Allah told Musa to strike the sea with his staff, and the water parted into two great walls with a dry path between.",
      "The believers crossed safely to the other side. Musa’s trust in Allah did not waver, even when everything looked impossible.",
    ],
    keyWords: [
      { ar: "بَحْرٌ", en: "sea" },
      { ar: "طَرِيقٌ", en: "path" },
    ],
    question: "Musa said, “My Lord is with me.” How do you think those words made the people feel?",
    reference: "Surah Ash-Shu‘ara 26:60–67",
    narration: null,
  },
  yunus: {
    slug: "yunus-in-the-whale",
    title: "Yunus and the great fish",
    paragraphs: [
      "Prophet Yunus (peace be upon him) was sent to a town that would not listen. He grew upset and left before Allah told him to go.",
      "He boarded a crowded ship. When a storm rose, the sailors drew lots, and Yunus went into the sea, where a great fish swallowed him.",
      "In the darkness inside the fish, Yunus turned to Allah and said, “There is no god but You. Glory be to You. I have done wrong.” He was sorry, and he meant it.",
      "Allah heard him. The fish placed Yunus on the shore, and Allah made a gourd plant grow to shade him while he recovered. Then Yunus returned to his people, and this time they believed.",
    ],
    keyWords: [
      { ar: "حُوتٌ", en: "great fish" },
      { ar: "دُعَاءٌ", en: "prayer" },
    ],
    question: "Yunus said sorry to Allah from a very dark place. Why is saying sorry a brave thing to do?",
    reference: "Surah Al-Anbiya 21:87–88 and Surah As-Saffat 37:139–148",
    narration: { kind: "file", src: "/media/narration-yunus.mp3" },
  },
  ibrahim: {
    slug: "ibrahim-and-his-guests",
    title: "Ibrahim welcomes his guests",
    paragraphs: [
      "One day, visitors arrived at the home of Prophet Ibrahim (peace be upon him). He did not know them, but he greeted them with “Peace!” and made them feel welcome.",
      "Without being asked, Ibrahim hurried to his family and prepared the best food he had, a roasted calf, and set it close to his guests.",
      "The guests did not eat, and Ibrahim felt worried. “Do not be afraid,” they said. They were angels, sent with good news: Ibrahim and his wife Sarah would have a son.",
      "Sarah was amazed, because they were old. But nothing is too hard for Allah, the All-Wise, the All-Knowing.",
    ],
    keyWords: [
      { ar: "ضَيْفٌ", en: "guest" },
      { ar: "سَلَامٌ", en: "peace" },
    ],
    question: "Ibrahim made strangers feel welcome. How can you welcome a guest at your home?",
    reference: "Surah Adh-Dhariyat 51:24–30",
    narration: null,
  },
  luqman: {
    slug: "luqmans-advice",
    title: "Luqman’s advice to his son",
    paragraphs: [
      "Luqman was a wise man whom Allah gave wisdom. One day he sat with his son and gave him gentle advice that people still remember.",
      "“My son, worship Allah alone. Be good to your mother and father, who cared for you when you were small.”",
      "“Even if a good deed is as tiny as a mustard seed, hidden inside a rock or high in the sky, Allah knows about it.”",
      "“Pray, encourage what is good, and be patient when things are hard. Do not turn your face away from people in pride. Walk gently, and lower your voice.”",
      "His son listened carefully. Luqman’s words were short, but each one was a whole lesson for life.",
    ],
    keyWords: [
      { ar: "حِكْمَةٌ", en: "wisdom" },
      { ar: "بُنَيَّ", en: "my dear son" },
    ],
    question: "Which piece of Luqman’s advice would you like to practice this week?",
    reference: "Surah Luqman 31:12–19",
    narration: { kind: "speech" },
  },
  sulayman: {
    slug: "sulayman-and-the-ant",
    title: "Sulayman and the ant",
    paragraphs: [
      "Prophet Sulayman (peace be upon him) had a great army of people, jinn and birds. One day they marched through a valley where many ants lived.",
      "A small ant called out to the others: “Ants, hurry into your homes, so Sulayman and his army do not step on you without knowing.”",
      "Allah had taught Sulayman to understand the speech of creatures. He heard the tiny ant and smiled.",
      "Instead of feeling proud, Sulayman prayed: “My Lord, help me to be thankful for the blessings You gave me and my parents, and to do good that pleases You.”",
    ],
    keyWords: [
      { ar: "نَمْلَةٌ", en: "ant" },
      { ar: "شُكْرٌ", en: "thankfulness" },
    ],
    question: "The ant looked after the others. Who looks after you, and how can you thank them?",
    reference: "Surah An-Naml 27:18–19",
    narration: { kind: "speech" },
  },
  maryam: {
    slug: "maryam-and-the-palm-tree",
    title: "Maryam and the palm tree",
    paragraphs: [
      "Maryam (peace be upon her) went to a quiet place far away when it was time for her baby, ‘Isa, to be born. She was tired and alone beside the trunk of a palm tree.",
      "A voice comforted her: “Do not be sad. Your Lord has placed a stream beneath you. Shake the trunk of the palm tree, and fresh, ripe dates will fall for you.”",
      "So Maryam ate, drank and rested, and her heart became calm. Allah cared for her in her hardest moment.",
    ],
    keyWords: [
      { ar: "نَخْلَةٌ", en: "palm tree" },
      { ar: "رُطَبٌ", en: "fresh dates" },
    ],
    question: "Allah sent Maryam food, water and comfort. What helps you feel calm?",
    reference: "Surah Maryam 19:22–26",
    narration: null,
  },
  cave: {
    slug: "the-sleepers-of-the-cave",
    title: "The young people of the cave",
    paragraphs: [
      "A group of young believers lived in a town where people worshipped idols. They held on to their faith and went to a cave, praying, “Our Lord, give us mercy and guide us.”",
      "Allah made them sleep in the cave for many, many years. The sun moved gently around the entrance, and their dog rested by the door.",
      "When they woke, they thought they had slept a day or part of a day. One of them went to town with an old coin, and everyone discovered how long it had really been.",
    ],
    keyWords: [
      { ar: "كَهْفٌ", en: "cave" },
      { ar: "فِتْيَةٌ", en: "young people" },
    ],
    question: "The young people stayed true together. Why is it easier to do good with friends?",
    reference: "Surah Al-Kahf 18:9–22",
    narration: null,
  },
};

export function readingMinutes(paragraphs: string[]) {
  const words = paragraphs.join(" ").split(/\s+/).length;
  return Math.max(2, Math.round(words / 70)); // gentle pace for 8–12-year-olds reading aloud
}
