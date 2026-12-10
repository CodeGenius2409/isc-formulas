// About the Creator: every word of the box at the bottom of the Settings page.
//
// HOW TO EDIT THIS FILE
// - Change only the text between the quotes. Keep the quotes and the comma at the end of each line.
// - To use an apostrophe inside the text, type ’ (a curly apostrophe), or put a backslash before a
//   straight one, like this: \'
// - To hide a part, make its text empty: two quotes with nothing between them, like ''.
//   An empty list, [], hides the list.
// - Words in [SQUARE BRACKETS] are placeholders waiting for your own words.
// - The version number in the footer is read from package.json, so it is not written here.
//
// After saving, the change shows when the app is rebuilt (npm run build), or straight away in npm run dev.

export const ABOUT = {
  // Your name, shown large under the box's heading.
  name: 'Devam Mehta',

  // One line about you, shown under your name.
  line: 'ISC Class [XI/XII] student, batch of 2028, in Dubai.',

  // Under "What I made": what the app is and what is in it.
  made: 'The ISC Formula Book: every formula in the 2028 ISC syllabus for Physics, Chemistry, Mathematics and Computer Science (7,818 of them), each with what its symbols mean and when it applies. Around it: more than 40 simulators and calculators, practice with spaced review, mock papers, an exam timetable, a data page of constants, and a vernier caliper and screw gauge to practise on. All of it works offline.',

  // Under "Who it’s for": who the app is meant for.
  forWho: 'ISC students, especially those taking the board exams in 2028, and anyone teaching them.',

  // Under "Why I made it": your reason for making the app.
  why: 'My Physics teacher would always tell us to make a chart in front of your table with all the formulas and one day I was bored at home so I decided to make this. At first, it was nothing more than a gimick but as I improved it day by day, it turned out to be useful.',

  // Under "The problem it solves": one bullet point per line. Add or remove lines as you like;
  // each line needs its quotes and a comma at the end.
  problems: [
    'Formulas are scattered across textbooks, guides and notes, and many include topics no longer in the 2028 syllabus.',
    'A formula alone isn’t enough: you need to know what each symbol means, its unit, and when you’re allowed to use it.',
    'Practicals and concepts are easier to understand when you can see them move and change the values yourself.',
    'Revision works better when the app reminds you what you’re about to forget, instead of rereading everything.',
  ],

  // Under "How it was built": the tools and how the formulas were checked.
  built: 'Built with React and TypeScript, as an offline web app, with help from Claude (Anthropic’s AI) as a coding partner. Formulas were checked against the official 2028 syllabus and past ISC papers.',

  // Under "Feedback": the sentence that asks for feedback.
  feedbackText: 'If you spot a wrong formula or have an idea, I’d love to hear it.',

  // Where feedback goes: a web address (https://...) or an email as mailto:you@example.com.
  // Leave it as '' to hide the whole Feedback part.
  feedbackLink: '',

  // The words of the feedback link itself.
  feedbackLinkText: 'Send feedback',

  // Read out by screen readers after the link when it opens in a new tab (web addresses only).
  newTabNote: '(opens in a new tab)',

  // The small line at the very bottom, after the version number.
  footer: 'Made in Dubai',

  // The word before the version number in the footer. Leave it as '' to hide the version.
  versionLabel: 'Version',

  // The headings inside the box. Leave one as '' to hide that heading (its text still shows).
  headings: {
    title: 'About the Creator',
    made: 'What I made',
    forWho: 'Who it’s for',
    why: 'Why I made it',
    problems: 'The problem it solves',
    built: 'How it was built',
    feedback: 'Feedback',
  },
};
