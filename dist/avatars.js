/* Shared avatar artwork and safe presentation; no account or email identifiers. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.GoFigureAvatars=api;})(typeof window==='undefined'?null:window,function(root){
 const presets=[
  ['cool-globe','Cool globe','<circle cx="32" cy="33" r="21"/><path d="M12 31h40M32 12c-15 10-15 32 0 42 15-10 15-32 0-42M17 45h30"/><path d="M16 26h14v9H19Zm18 0h14l-3 9H34Zm-4 3h4" fill="#2339bd"/><path d="M27 42q5 4 10 0"/>'],
  ['lucky-duck','Lucky duck','<path d="M12 36c9 3 12 1 14-3-9-17 17-26 21-10 1 7-4 10-7 13 17 1 13 18-7 18-16 0-24-7-21-18Z" fill="#ffd34b"/><path d="m46 23 10 5-11 3M24 42q8 8 17 1"/><circle cx="39" cy="23" r="1.7" fill="#2339bd"/>'],
  ['space-cadet','Space cadet','<circle cx="32" cy="32" r="17" fill="#ffd34b"/><ellipse cx="32" cy="34" rx="29" ry="7" transform="rotate(-25 32 34)"/><path d="M23 20q7 13 8 28m5-32q-1 12 12 18M49 11v6m-3-3h6"/>'],
  ['good-egg','Good egg','<path d="M17 20c3-13 17-8 23-4 11-3 19 10 14 19 8 15-8 24-20 19-17 7-30-6-22-19-4-5-3-13 5-15Z" fill="#fff8e7"/><circle cx="32" cy="34" r="13" fill="#ffd34b"/><circle cx="28" cy="32" r="1.4" fill="#2339bd"/><circle cx="37" cy="32" r="1.4" fill="#2339bd"/><path d="M28 39q5 4 9-1"/>'],
  ['big-brain','Big brain','<path d="M31 16c-8-7-17 1-16 8-10 3-11 16-4 21-1 10 12 14 20 7 8 7 21 3 20-7 7-5 6-18-4-21 1-7-8-15-16-8Z" fill="#ffd34b"/><path d="M31 17v34M20 20q-1 10 10 10M14 33q9-5 10 4m-9 11q1-7 10-7M42 20q1 10-10 10m16 3q-9-5-10 4m9 11q-1-7-10-7"/>'],
  ['night-owl','Night owl','<path d="m13 15 13 6h12l13-6v29c-8 15-30 15-38 0Z" fill="#ffd34b"/><circle cx="24" cy="32" r="10" fill="#fff8e7"/><circle cx="42" cy="32" r="10" fill="#fff8e7"/><circle cx="25" cy="32" r="3" fill="#2339bd"/><circle cx="41" cy="32" r="3" fill="#2339bd"/><path d="m29 41 4 5 4-5M25 54v5m15-5v5"/>'],
  ['ghost-mode','Ghost mode','<path d="M15 52V29c0-25 35-25 35 0v23l-7-5-6 5-6-5-8 5-4-5Z" fill="#fff8e7"/><ellipse cx="26" cy="29" rx="3" ry="5" fill="#2339bd"/><ellipse cx="40" cy="29" rx="3" ry="5" fill="#2339bd"/><path d="M28 41q5-5 10 0"/>'],
  ['cat-person','Cat person','<path d="m13 15 17 9h6l16-9v28c-6 19-33 19-39 0Z" fill="#ffd34b"/><path d="m22 33 5 2m12 0 5-2m-13 7 3 3 3-3m-3 3v5m-18-5L7 41m10 7-10 2m42-7 9-2m-10 7 10 2"/>'],
  ['hot-dog','Hot dog','<g transform="rotate(-30 32 32)"><rect x="18" y="9" width="28" height="47" rx="14" fill="#ffd34b"/><rect x="24" y="7" width="16" height="49" rx="8" fill="#fff8e7"/><path d="m31 15 5 5-7 7 7 7-7 7 5 5"/></g>'],
  ['double-six','Double six','<rect x="9" y="11" width="30" height="31" rx="5" fill="#fff8e7"/><rect x="28" y="29" width="29" height="29" rx="5" fill="#ffd34b"/><g fill="#2339bd" stroke="none"><circle cx="17" cy="19" r="2"/><circle cx="31" cy="19" r="2"/><circle cx="17" cy="27" r="2"/><circle cx="31" cy="27" r="2"/><circle cx="17" cy="35" r="2"/><circle cx="36" cy="36" r="2"/><circle cx="49" cy="36" r="2"/><circle cx="36" cy="44" r="2"/><circle cx="49" cy="44" r="2"/><circle cx="36" cy="52" r="2"/><circle cx="49" cy="52" r="2"/></g>'],
  ["couch-potato", "Couch potato", "<rect x=\"14\" y=\"19\" width=\"36\" height=\"27\" rx=\"8\" fill=\"#fff8e7\"/><path d=\"M23 36c-5-5-5-16 0-21 8-9 23-2 20 10-1 8-6 15-11 15Z\" fill=\"#ffd34b\"/><g fill=\"#2339bd\" stroke=\"none\"><circle cx=\"27\" cy=\"23\" r=\"1.7\"/><circle cx=\"36\" cy=\"23\" r=\"1.7\"/></g><path d=\"M27 30q4 4 8 0\"/><path d=\"M10 34a6 6 0 0 1 12 0v6h20v-6a6 6 0 0 1 12 0v17H10Z\" fill=\"#fff8e7\"/><path d=\"M16 51v5m32-5v5\"/>"],
  ["bookworm", "Bookworm", "<path d=\"M10 25q11-5 22 2 11-7 22-2v27q-11-4-22 2-11-6-22-2Z\" fill=\"#fff8e7\"/><path d=\"M32 28v25M16 34l9 2m-9 6 9 2m14-8 9-2m-9 10 9-2\"/><path d=\"M32 31V18c0-12 16-12 16-2 0 5-4 8-8 7v8\" fill=\"#ffd34b\"/><circle cx=\"40\" cy=\"14\" r=\"1.8\" fill=\"#2339bd\" stroke=\"none\"/><path d=\"M44 20q-2 1-4-1\"/>"],
  ["big-cheese", "Big cheese", "<path d=\"M10 28 39 14l15 14v23H10Z\" fill=\"#ffd34b\"/><path d=\"M10 28h44M39 14v14\"/><circle cx=\"23\" cy=\"38\" r=\"3.5\" fill=\"#fff8e7\"/><circle cx=\"42\" cy=\"43\" r=\"4\" fill=\"#fff8e7\"/><path d=\"M14 51v-4a4 4 0 0 1 8 0v4m9-23 3-6\"/>"],
  ["slow-starter", "Slow starter", "<path d=\"M12 45h25q8 0 13-7c5-4 9 6 4 12H15q-8 0-3-5Z\" fill=\"#ffd34b\"/><circle cx=\"26\" cy=\"32\" r=\"16\" fill=\"#fff8e7\"/><path d=\"M29 40c-12 4-17-13-7-16 10-3 14 10 7 11-5 1-6-4-3-5M49 39l-1-12m6 11 3-12\"/><g fill=\"#2339bd\" stroke=\"none\"><circle cx=\"48\" cy=\"25.5\" r=\"2\"/><circle cx=\"57\" cy=\"24.5\" r=\"2\"/></g>"],
  ["top-banana", "Top banana", "<path d=\"M43 12c11 16 1 37-17 41-8 2-15-1-18-7l2-3c15 6 31-12 29-27Z\" fill=\"#ffd34b\"/><g transform=\"translate(35 40) rotate(-40) scale(.72) translate(-34 -39)\"><g fill=\"#2339bd\" stroke=\"none\"><circle cx=\"30\" cy=\"37\" r=\"1.6\"/><circle cx=\"38\" cy=\"37\" r=\"1.6\"/></g><path d=\"M31 42q3 3 6 0\"/></g>"],
  ["small-fry", "Small fry", "<g fill=\"#fff8e7\"><rect x=\"17\" y=\"14\" width=\"7\" height=\"24\" rx=\".8\"/><rect x=\"28\" y=\"9\" width=\"7\" height=\"27\" rx=\".8\"/><rect x=\"39\" y=\"17\" width=\"7\" height=\"20\" rx=\".8\"/><path d=\"M11 30q21 11 43 0l-7 25H18Z\"/></g><g fill=\"#2339bd\" stroke=\"none\"><circle cx=\"24\" cy=\"41\" r=\"1.8\"/><circle cx=\"40\" cy=\"41\" r=\"1.8\"/></g><path d=\"M27 46q5 4 10 0\"/>"],
  ["busy-bee", "Busy bee", "<path d=\"M29 27C12 14 24 6 33 25c4-20 22-15 9 1\" fill=\"#fff8e7\"/><path d=\"m44 27 1-9m4 12 5-8m-40 18-7 5\"/><ellipse cx=\"31\" cy=\"38\" rx=\"20\" ry=\"13\" transform=\"rotate(-12 31 38)\" fill=\"#ffd34b\"/><path d=\"M23 27q-2 12 6 23m5-25q-2 12 6 23\"/><circle cx=\"43\" cy=\"36\" r=\"2\" fill=\"#2339bd\" stroke=\"none\"/><path d=\"M45 43q-3 1-5-2\"/>"],
  ["wild-card", "Wild card", "<g transform=\"rotate(-13 30 33)\"><rect x=\"12\" y=\"12\" width=\"32\" height=\"42\" rx=\"4\" fill=\"#ffd34b\"/></g><g transform=\"rotate(9 36 34)\"><rect x=\"23\" y=\"12\" width=\"29\" height=\"43\" rx=\"4\" fill=\"#fff8e7\"/><path d=\"m38 23 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z\" fill=\"#ffd34b\"/><path d=\"M28 17h3m13 33h3\"/></g>"],
  ["early-bird", "Early bird", "<path d=\"m27 17-3-8 8 5 2-7 5 8\" fill=\"#fff8e7\"/><path d=\"M27 52l-1 6m11-6 2 6\"/><path d=\"M13 38c7 1 10-4 10-12 0-15 20-18 24-6l-1 3 9 4-11 3c-1 2-3 4-5 5 11 14-8 23-20 14Z\" fill=\"#fff8e7\"/><path d=\"M25 34q-1 10 10 9\"/><circle cx=\"39\" cy=\"21\" r=\"2\" fill=\"#2339bd\" stroke=\"none\"/>"],
  ["coffee-break", "Coffee break", "<path d=\"M46 29h4c12 0 10 16-4 16\"/><path d=\"M15 25h31v15c0 16-31 16-31 0Z\" fill=\"#ffd34b\"/><path d=\"M13 55h37M23 19c-6-7 5-7 0-14m12 14c-6-7 5-7 0-14\"/><g fill=\"#2339bd\" stroke=\"none\"><circle cx=\"24\" cy=\"35\" r=\"1.7\"/><circle cx=\"37\" cy=\"35\" r=\"1.7\"/></g><path d=\"M26 43q5 4 10 0\"/>"]
 ].map(([id,name,art])=>({id,name,art,background:['cool-globe','good-egg','ghost-mode','bookworm','small-fry','early-bird'].includes(id)?'#ffd34b':'#fff8e7'}));
 const packPresets=[
  {
    "id": "leap-year",
    "name": "Leap year",
    "art": "<path d='M13 28C8 15 22 8 29 19q3-1 6 0c7-11 21-4 16 9 12 14-2 24-19 24S1 42 13 28Z' fill='#ffd34b'/><circle cx='21' cy='24' r='7' fill='#fff8e7'/><circle cx='43' cy='24' r='7' fill='#fff8e7'/><circle cx='22' cy='24' r='2.8' fill='#2339bd' stroke='none'/><circle cx='42' cy='24' r='2.8' fill='#2339bd' stroke='none'/><path d='M19 38q13 11 26 0M15 35h3m28 0h3'/>",
    "background": "#fff8e7",
    "tier": "Uncommon"
  },
  {
    "id": "butter-up",
    "name": "Butter up",
    "art": "<g transform='rotate(-8 32 32)'><path d='M15 30C-1 16 23 8 32 13c11-5 32 4 17 17v17q0 5-5 5H20q-5 0-5-5Z' fill='#ffd34b'/><path d='M19 29q-10-9 4-12 5-1 9 1 8-3 14 1 6 4-1 10v18H19Z' fill='#fff8e7'/><path d='m25 24 11-3 2 7-11 3Z' fill='#ffd34b'/><circle cx='25' cy='36' r='2' fill='#2339bd' stroke='none'/><circle cx='39' cy='36' r='2' fill='#2339bd' stroke='none'/><path d='M28 41q4 4 8 0'/></g>",
    "background": "#fff8e7",
    "tier": "Common"
  },
  {
    "id": "star-player",
    "name": "Star player",
    "art": "<path d='M9 32l5-4M8 42l12-10M14 49l7-6'/><path d='M36 10l7 11 13 1-9 10 3 13-13-5-11 7 1-14-10-8 13-3Z' fill='#ffd34b'/><circle cx='33' cy='28' r='1.8' fill='#2339bd' stroke='none'/><path d='m40 28 3-2m-10 7q5 4 9-1'/>",
    "background": "#fff8e7",
    "tier": "Rare"
  },
  {
    "id": "quiz-bot",
    "name": "Quiz bot",
    "art": "<path d='M32 15v6M12 29H8v11h5m38-11h5v11h-5' fill='#fff8e7'/><circle cx='32' cy='11' r='4' fill='#fff8e7'/><rect x='12' y='20' width='40' height='30' rx='7' fill='#fff8e7'/><rect x='18' y='26' width='28' height='12' rx='5' fill='#2339bd'/><circle cx='25' cy='32' r='2.6' fill='#ffd34b' stroke='none'/><circle cx='39' cy='32' r='2.6' fill='#ffd34b' stroke='none'/><path d='M26 44h12'/>",
    "background": "#ffd34b",
    "tier": "Legendary"
  },
  {
    "id": "whale-done",
    "name": "Whale done",
    "art": "<path d='M41 19q-2-10-9-8m13 7q1-9 7-6'/><path d='M20 35Q25 21 38 22C59 23 59 50 37 51Q16 53 12 36Q6 33 7 24Q13 24 16 29Q17 22 23 20Q24 29 20 35Z' fill='#ffd34b'/><path d='M29 38q-1 7 8 5m9-3q4 3 7-1'/><circle cx='42' cy='32' r='2.3' fill='#2339bd' stroke='none'/>",
    "background": "#fff8e7",
    "tier": "Uncommon"
  },
  {
    "id": "bright-idea",
    "name": "Bright idea",
    "art": "<path d='M24 42c0-8-8-8-8-19a16 16 0 0 1 32 0c0 11-8 11-8 19Z' fill='#ffd34b'/><path d='M24 42v9l5 5h6l5-5v-9Zm1 5h14m-13 5h12' fill='#fff8e7'/><circle cx='25' cy='24' r='2.1' fill='#2339bd' stroke='none'/><circle cx='39' cy='24' r='2.1' fill='#2339bd' stroke='none'/><path d='M28 31q4 4 8 0M9 15l3 2M6 28h4m42-11 3-2m-1 13h4'/>",
    "background": "#fff8e7",
    "tier": "Common"
  },
  {
    "id": "pop-quiz",
    "name": "Pop quiz",
    "art": "<path d='M14 30C5 24 9 15 17 17c-1-9 9-10 13-4 4-10 15-6 15 2 10-4 15 8 5 15Z' fill='#fff8e7'/><path d='M17 23q3-5 8-1m8-3q4-4 7 1'/><path d='M12 27h40l-6 26H18Z' fill='#fff8e7'/><path d='M20 27h7l2 26h-5Zm17 0h7l-4 26h-5Z' fill='#ffd34b'/>",
    "background": "#ffd34b",
    "tier": "Common"
  },
  {
    "id": "fast-track",
    "name": "Fast track",
    "art": "<g transform='rotate(12 32 32)'><path d='M17 12v43m0-39c12-10 24 5 35-3v25c-11 8-23-7-35 3Z' fill='#fff8e7'/><path d='M17 16q4-3 9-3v8q-5 0-9 3Zm9 5 9 2v8l-9-2Zm9-6 9 1v8l-9-1Zm9 9q4 0 8-3v8q-4 3-8 3Zm-27 9q4-4 9-4v9q-5 0-9 3Zm18-2 9 1v9l-9-1Z' fill='#2339bd' stroke='none'/></g>",
    "background": "#fff8e7",
    "tier": "Common"
  },
  {
    "id": "fun-guy",
    "name": "Fun guy",
    "art": "<path d='M22 30c0 9-7 14-4 19 4 7 24 7 28 0 3-5-4-10-4-19Z' fill='#fff8e7'/><path d='M10 29c1-9 10-19 22-19s21 10 22 19q1 5-6 5H16q-7 0-6-5Z' fill='#ffd34b'/><circle cx='20' cy='26' r='3.6' fill='#fff8e7'/><circle cx='33' cy='19' r='4.5' fill='#fff8e7'/><circle cx='45' cy='26' r='3' fill='#fff8e7'/><circle cx='26' cy='41' r='1.9' fill='#2339bd' stroke='none'/><circle cx='38' cy='41' r='1.9' fill='#2339bd' stroke='none'/><path d='M29 46q3 3 6 0'/>",
    "background": "#fff8e7",
    "tier": "Uncommon"
  },
  {
    "id": "on-point",
    "name": "On point",
    "art": "<g transform='rotate(37 32 32)'><path d='M24 14q0-5 5-5h6q5 0 5 5v30l-8 12-8-12Z' fill='#fff8e7'/><path d='M24 21h16v23l-5-2-3 2-3-2-5 2Z' fill='#ffd34b'/><path d='M24 16h16m-8 5v22m-3 9h6'/><path d='M29 52h6l-3 4Z' fill='#2339bd'/></g><path d='M25 53h19'/>",
    "background": "#fff8e7",
    "tier": "Common"
  },
  {
    "id": "snappy",
    "name": "Snappy",
    "art": "<path d='M15 39 9 34l-3 4m12 6-7-1-1 4m13 1-6 3v3M49 39l6-5 3 4m-12 6 7-1 1 4m-13 1 6 3v3M22 35l-9-7m29 7 9-7'/><path d='M15 29Q4 27 10 17l5 5 2-9q11 11-2 16Zm34 0q11-2 5-12l-5 5-2-9Q36 24 49 29Z' fill='#ffd34b'/><path d='M15 38c0-16 34-16 34 0s-34 16-34 0Z' fill='#ffd34b'/><circle cx='26' cy='26' r='4' fill='#fff8e7'/><circle cx='38' cy='26' r='4' fill='#fff8e7'/><circle cx='26' cy='26' r='1.6' fill='#2339bd' stroke='none'/><circle cx='38' cy='26' r='1.6' fill='#2339bd' stroke='none'/><path d='M27 39q5 5 10 0'/>",
    "background": "#fff8e7",
    "tier": "Rare"
  },
  {
    "id": "eight-ball",
    "name": "Eight ball",
    "art": "<circle cx='32' cy='32' r='22' fill='#2339bd' stroke='none'/><g transform='rotate(-19 32 32)'><circle cx='32' cy='30' r='14' fill='#fff8e7'/><circle cx='32' cy='26' r='3.4' fill='#fff8e7'/><circle cx='32' cy='34' r='4.5' fill='#fff8e7'/><path d='M20 44q5 4 11 4' stroke='#fff8e7'/></g>",
    "background": "#ffd34b",
    "tier": "Uncommon"
  },
  {
    "id": "double-take",
    "name": "Double take",
    "art": "<path d='M19 39Q32 31 35 12q11 6 10 24'/><path d='M35 12Q26 7 14 17q12 7 21-5Z' fill='#ffd34b'/><circle cx='20' cy='42' r='11' fill='#ffd34b'/><circle cx='44' cy='39' r='11' fill='#ffd34b'/><circle cx='17' cy='41' r='1.7' fill='#2339bd' stroke='none'/><circle cx='24' cy='41' r='1.7' fill='#2339bd' stroke='none'/><circle cx='40' cy='38' r='1.7' fill='#2339bd' stroke='none'/><circle cx='47' cy='38' r='1.7' fill='#2339bd' stroke='none'/><path d='M18 46q3 2 5-1m18-2q3 2 5-1'/>",
    "background": "#fff8e7",
    "tier": "Common"
  },
  {
    "id": "eye-spy",
    "name": "Eye spy",
    "art": "<g transform='translate(2 2) scale(.93)'><path d='m36 42 13 13q3 2 6-3l-1-3-13-13Z' fill='#ffd34b'/><circle cx='28' cy='28' r='19' fill='#fff8e7'/><path d='M13 28q15-18 30 0-15 18-30 0Z' fill='#ffd34b'/><circle cx='28' cy='28' r='5' fill='#2339bd' stroke='none'/><circle cx='30' cy='26' r='1.7' fill='#fff8e7' stroke='none'/></g>",
    "background": "#ffd34b",
    "tier": "Rare"
  },
  {
    "id": "hot-streak",
    "name": "Hot streak",
    "art": "<path d='M24 10q17 6 18 22 5-3 6-10c19 39-39 43-35 10q1-8 6-11l2 9q10-6 3-20Z' fill='#ffd34b'/><path d='M32 53q-16-3-7-16l4 6q6-6 4-13c16 12 10 23-1 23Z' fill='#fff8e7'/><path d='m12 13 2 4m28-6-2 5'/>",
    "background": "#fff8e7",
    "tier": "Legendary"
  },
  {
    "id": "chill-out",
    "name": "Chill out",
    "art": "<path d='m17 29 14 26q1 2 2 0l14-26Z' fill='#ffd34b'/><path d='m24 39 11 9m-6-13 10 8m-1-7-11 9'/><path d='M16 26a16 16 0 0 1 32 0c8 5 3 11-3 8v5a4 4 0 0 1-8 0v-5q-5 3-10 0-5 4-9 0c-8 2-10-6-2-8Z' fill='#fff8e7'/><circle cx='25' cy='23' r='2' fill='#2339bd' stroke='none'/><circle cx='39' cy='23' r='2' fill='#2339bd' stroke='none'/><path d='M28 28q4 4 8 0'/>",
    "background": "#ffd34b",
    "tier": "Common"
  },
  {
    "id": "big-puff",
    "name": "Big puff",
    "art": "<path d='M17 31 7 24q-4 8 0 17l10-6M29 17l-3-7 10 5 5-6 2 9m-18 30 5 7 3-5 8 4-1-6' fill='#fff8e7'/><path d='M14 33C14 11 46 8 51 28l6 4-6 4c-6 22-37 16-37-3Z' fill='#ffd34b'/><path d='M24 30q-12 1-2 9l5-3m5-12v1m-2 17v1m7-4v1'/><circle cx='42' cy='28' r='3' fill='#fff8e7'/><circle cx='43' cy='28' r='1.7' fill='#2339bd' stroke='none'/>",
    "background": "#fff8e7",
    "tier": "Uncommon"
  },
  {
    "id": "moon-nap",
    "name": "Moon nap",
    "art": "<path d='M37 10C2 5 1 55 35 54q17-1 20-18c-19 13-35-12-18-26Z' fill='#ffd34b'/><path d='M16 30q4 5 8 0m-2 10q5 5 10 0M45 13v12m-6-6h12m2 7v6m-3-3h6'/>",
    "background": "#fff8e7",
    "tier": "Rare"
  },
  {
    "id": "number-one",
    "name": "Number one",
    "art": "<g transform='rotate(-11 32 32)'><path d='M20 54v-9L10 31q-1-7 5-6l8 6V13c0-7 10-8 10 0v11q5-5 9 1 4-2 7 2 6 0 6 6l-4 9-5 4v8Z' fill='#ffd34b'/><path d='M33 24v6m9-5v6m7-4v5M20 47h26m-17-10 5-4v10m-4 0h8'/></g>",
    "background": "#fff8e7",
    "tier": "Common"
  },
  {
    "id": "good-vibes",
    "name": "Good vibes",
    "art": "<circle cx='32' cy='32' r='22' fill='#2339bd' stroke='none'/><circle cx='32' cy='32' r='12' fill='#ffd34b'/><circle cx='32' cy='32' r='3' fill='#fff8e7'/><path d='M15 29q2-11 14-14M20 30q1-8 9-10m20 15q-2 11-14 14m9-15q-1 8-9 10' stroke='#fff8e7'/>",
    "background": "#ffd34b",
    "tier": "Rare"
  },
  {
    "id": "seal-deal",
    "name": "Seal deal",
    "art": "<path d='M12 33C12 3 52 3 52 33c0 18-40 18-40 0Z' fill='#fff8e7'/><circle cx='23' cy='25' r='2.3' fill='#2339bd' stroke='none'/><circle cx='41' cy='25' r='2.3' fill='#2339bd' stroke='none'/><path d='M29 31q3-2 6 0l-3 3Z' fill='#2339bd'/><path d='M32 34q-3 6-8 3m8-3q3 6 8 3M18 33l-11-2m11 6L8 40m38-7 11-2m-11 6 10 3'/><path d='M32 47 20 42v12l12-5 12 5V42Z' fill='#ffd34b'/><circle cx='32' cy='48' r='3' fill='#ffd34b'/>",
    "background": "#fff8e7",
    "tier": "Uncommon"
  },
  {
    "id": "deep-dish",
    "name": "Deep dish",
    "art": "<g transform='rotate(-13 32 32)'><path d='M11 20Q32 6 53 20L43 36v6a3 3 0 0 1-6 0l-5 12Z' fill='#ffd34b'/><path d='M10 20q-3-4 1-6 21-13 42 0 4 2 1 6l-2 2Q32 10 12 22Z' fill='#fff8e7'/><circle cx='25' cy='25' r='3.6' fill='#fff8e7'/><circle cx='40' cy='24' r='3.3' fill='#fff8e7'/><circle cx='32' cy='35' r='3.8' fill='#fff8e7'/></g>",
    "background": "#fff8e7",
    "tier": "Common"
  },
  {
    "id": "game-on",
    "name": "Game on",
    "art": "<path d='M13 24q2-8 11-7l8 2 8-2q9-1 11 7l5 17c2 10-7 12-12 5l-6-7H26l-6 7c-5 7-14 5-12-5Z' fill='#ffd34b'/><path d='M18 28h4v-4h3v4h4v3h-4v4h-3v-4h-4Z' fill='#fff8e7'/><circle cx='40' cy='31' r='2.8' fill='#2339bd' stroke='none'/><circle cx='46' cy='26' r='2.8' fill='#2339bd' stroke='none'/>",
    "background": "#fff8e7",
    "tier": "Uncommon"
  },
  {
    "id": "rain-check",
    "name": "Rain check",
    "art": "<g transform='rotate(11 32 32)'><path d='M32 8v7m0 13v21a6 6 0 0 1-12 0'/><path d='M9 34a23 21 0 0 1 46 0q-7-6-15 0-8-6-16 0-8-6-15 0Z' fill='#fff8e7'/><path d='M24 34q0-16 8-21 8 5 8 21-8-6-16 0Z' fill='#ffd34b'/><path d='M14 39v4m31-3v6m6-8v3'/></g>",
    "background": "#ffd34b",
    "tier": "Common"
  },
  {
    "id": "swish",
    "name": "Swish",
    "art": "<path d='M10 24h6M6 32h8m-5 8h7'/><circle cx='36' cy='32' r='20' fill='#ffd34b'/><path d='M22 18q15 13 28 28M22 46q15-13 28-28M16 32q15-1 20-20m0 40q1-15 20-20'/>",
    "background": "#fff8e7",
    "tier": "Common"
  },
  {
    "id": "sly-fox",
    "name": "Sly fox",
    "art": "<path d='M12 34 9 13l16 8q7-3 14 0l16-8-3 21 3 3-19 15q-4 3-8 0L9 37Z' fill='#ffd34b'/><path d='M10 37q13-1 22 10 9-11 22-10L36 52q-4 3-8 0Z' fill='#fff8e7'/><path d='m17 27-2-7 6 4m26 3 2-7-6 4m-22 8 5 2m12 0 5-2'/><path d='M28 46q4-2 8 0l-4 4Z' fill='#2339bd'/>",
    "background": "#fff8e7",
    "tier": "Legendary"
  },
  {
    "id": "photo-finish",
    "name": "Photo finish",
    "art": "<path d='M22 21l3-7h14l3 7m-27 0v-4h5v4' fill='#fff8e7'/><rect x='9' y='21' width='46' height='29' rx='5' fill='#fff8e7'/><circle cx='32' cy='35' r='11' fill='#ffd34b'/><path d='M26 34q1-5 6-5m13-2h4'/>",
    "background": "#ffd34b",
    "tier": "Uncommon"
  },
  {
    "id": "good-sport",
    "name": "Good sport",
    "art": "<path d='M18 22C19 9 45 9 46 22l3 15c2 18-36 18-34 0Z' fill='#fff8e7'/><path d='M20 16C5 15 5 43 13 40q6-2 7-24Zm24 0c15-1 15 27 7 24q-6-2-7-24Z' fill='#ffd34b'/><circle cx='25' cy='28' r='2.1' fill='#2339bd' stroke='none'/><circle cx='39' cy='28' r='2.1' fill='#2339bd' stroke='none'/><path d='M27 42v7c0 8 10 8 10 0v-7Z' fill='#ffd34b'/><path d='M29 34q3-2 6 0l-3 3Z' fill='#2339bd'/><path d='M32 37v3q-4 5-9 1m9-1q4 5 9 1m-9 3v4'/>",
    "background": "#fff8e7",
    "tier": "Common"
  },
  {
    "id": "bullseye",
    "name": "Bullseye",
    "art": "<circle cx='29' cy='35' r='20' fill='#fff8e7'/><circle cx='29' cy='35' r='13' fill='#ffd34b'/><circle cx='29' cy='35' r='6' fill='#fff8e7'/><path d='M29 35l17-17'/><path d='M42 22v-6l6-6v6h6l-6 6Z' fill='#2339bd'/>",
    "background": "#ffd34b",
    "tier": "Uncommon"
  },
  {
    "id": "sweet-tooth",
    "name": "Sweet tooth",
    "art": "<g transform='rotate(-20 32 32)'><path d='M18 29 8 22l2 10-2 10 10-7m28-6 10-7-2 10 2 10-10-7' fill='#ffd34b'/><circle cx='32' cy='32' r='15' fill='#fff8e7'/><path d='M18 28q8-2 11-10M20 40q15-7 17-22M27 46q15-7 17-22M36 46q7-5 10-11'/></g>",
    "background": "#fff8e7",
    "tier": "Common"
  },
  {
    "id": "day-dream",
    "name": "Day dream",
    "art": "<path d='M39 6v3m12 3-3 3m10 8h-4M26 10l3 4'/><circle cx='39' cy='24' r='10' fill='#ffd34b'/><path d='M18 49C5 49 3 32 15 30c0-15 22-18 26-4 6-2 11 3 10 8 9 3 6 15-3 15Z' fill='#fff8e7'/><path d='M19 36q3 5 7 0m9 0q4 5 7 0m-15 6q3 2 6 0'/>",
    "background": "#fff8e7",
    "tier": "Common"
  },
  {
    "id": "good-knight",
    "name": "Good knight",
    "art": "<path d='M19 47q0-9 10-17l-12 4-5-6 12-14-1-6 10 5c14 3 16 19 14 34Z' fill='#fff8e7'/><path d='M34 18q12 4 8 23m-12-8 4-5M16 28l1-1'/><circle cx='26' cy='21' r='2' fill='#2339bd' stroke='none'/><rect x='15' y='46' width='36' height='7' rx='3' fill='#fff8e7'/>",
    "background": "#ffd34b",
    "tier": "Rare"
  },
  {
    "id": "stack-attack",
    "name": "Stack attack",
    "art": "<path d='M11 30c0-23 42-23 42 0Z' fill='#ffd34b'/><path d='m21 22 2-1m9-3h1m7 5 2 1'/><path d='M11 42h42q0 10-8 10H19q-8 0-8-10Z' fill='#ffd34b'/><rect x='9' y='35' width='46' height='8' rx='4' fill='#fff8e7'/><path d='M11 30h42l-4 6H33l-6 5-7-5h-5Z' fill='#ffd34b'/>",
    "background": "#fff8e7",
    "tier": "Common"
  },
  {
    "id": "all-ears",
    "name": "All ears",
    "art": "<path d='M18 27C11 8 24 3 28 24h8C40 5 53 8 46 27c15 11 6 27-14 27S3 38 18 27Z' fill='#fff8e7'/><path d='m21 17 2 6m20-6-2 6'/><circle cx='23' cy='36' r='2.3' fill='#2339bd' stroke='none'/><circle cx='41' cy='36' r='2.3' fill='#2339bd' stroke='none'/><path d='m30 40 2 2 2-2m-2 2q-2 5-6 2m6-2q2 5 6 2'/>",
    "background": "#ffd34b",
    "tier": "Uncommon"
  },
  {
    "id": "high-score",
    "name": "High score",
    "art": "<path d='M13 35h38l4 7v9H9v-9Z' fill='#fff8e7'/><path d='M10 42h44m-37 5h10m12-8h6'/><g transform='rotate(-16 32 32)'><rect x='29' y='18' width='6' height='21' rx='1' fill='#fff8e7'/><circle cx='32' cy='17' r='10' fill='#ffd34b'/><path d='M27 16q1-4 5-4'/></g>",
    "background": "#fff8e7",
    "tier": "Uncommon"
  },
  {
    "id": "air-mail",
    "name": "Air mail",
    "art": "<path d='M9 29 52 12 40 51 27 40l-8 6v-12Z' fill='#fff8e7'/><path d='M19 46v-12L52 12 27 40Z' fill='#ffd34b'/><path d='m14 42-4 4m13 4-4 4'/>",
    "background": "#ffd34b",
    "tier": "Common"
  },
  {
    "id": "top-hat",
    "name": "Top hat",
    "art": "<g transform='rotate(8 32 32)'><path d='M20 34 16 12q16-4 32 0l-4 22Z' fill='#ffd34b'/><path d='M19 26h26l-1 8H20Z' fill='#fff8e7'/><path d='M11 33q21 5 42 0'/></g><path d='M32 49c-6-9-12 5-18-2q1 11 18 5 17 6 18-5c-6 7-12-7-18 2Z' fill='#2339bd'/><circle cx='26' cy='41' r='1.8' fill='#2339bd' stroke='none'/><circle cx='39' cy='42' r='1.8' fill='#2339bd' stroke='none'/>",
    "background": "#fff8e7",
    "tier": "Common"
  },
  {
    "id": "many-hands",
    "name": "Many hands",
    "art": "<path d='M15 33C12 4 52 4 49 33q0 5 6 2c6 6-4 14-11 8q1 7 6 5 0 9-11 5-5-2-7-8-2 6-7 8-11 4-11-5 5 2 6-5-7 6-11-1-3-4 0-7 6 3 6-2Z' fill='#ffd34b'/><circle cx='24' cy='29' r='2.3' fill='#2339bd' stroke='none'/><circle cx='40' cy='29' r='2.3' fill='#2339bd' stroke='none'/><path d='M28 35q4 5 8 0M21 21l2-2'/>",
    "background": "#fff8e7",
    "tier": "Rare"
  },
  {
    "id": "cup-winner",
    "name": "Cup winner",
    "art": "<path d='M17 20H8q0 15 15 15m18 0q15 0 15-15h-9M28 38q2 7-5 11h18q-7-4-5-11' fill='#fff8e7'/><rect x='19' y='49' width='26' height='6' rx='1' fill='#fff8e7'/><path d='M17 13h30c0 36-30 36-30 0Z' fill='#ffd34b'/><path d='m32 18 2 4 5 1-4 3 1 5-4-2-4 2 1-5-4-3 5-1Z' fill='#fff8e7'/>",
    "background": "#fff8e7",
    "tier": "Uncommon"
  },
  {
    "id": "prickly",
    "name": "Prickly",
    "art": "<path d='M24 40v-6H16a7 7 0 0 1-7-7v-6a4 4 0 0 1 8 0v5h7v-9c0-11 16-11 16 0v12h7v-5a4 4 0 0 1 8 0v6q0 6-7 6h-8v5Z' fill='#ffd34b'/><path d='M17 39h30l-4 15H21Z' fill='#fff8e7'/><circle cx='26' cy='45' r='1.7' fill='#2339bd' stroke='none'/><circle cx='38' cy='45' r='1.7' fill='#2339bd' stroke='none'/><path d='M29 49q3 3 6 0m-15-32 4 2m13-7 3-3m-7 16v4m-9 4-3 3'/>",
    "background": "#fff8e7",
    "tier": "Common"
  },
  {
    "id": "disco-otter",
    "name": "Disco Otter",
    "art": "<circle cx=\"15\" cy=\"24\" r=\"5.5\" fill=\"#fff8e7\"/><circle cx=\"49\" cy=\"24\" r=\"5.5\" fill=\"#fff8e7\"/><path d=\"M11 36C11 20 21 15 32 15S53 20 53 36C53 46 43 54 32 54S11 46 11 36Z\" fill=\"#fff8e7\"/><path d=\"M16 43Q17 35 32 36Q47 35 48 43Q44 53 32 53Q20 53 16 43\" fill=\"#ffd34b\" stroke=\"none\"/><path d=\"M13 27Q22 24 30 27C30 39 15 39 13 27ZM34 27Q42 24 51 27C49 39 34 39 34 27Z\" fill=\"#2339bd\"/><path d=\"M30 28H34M28 40Q32 38 36 40L32 43Z\" fill=\"#2339bd\"/><path d=\"M26 46Q29 48 32 43Q35 48 38 46M18 40L7 38M18 44L9 46M46 40L57 38M46 44L55 46\"/><path d=\"M22 27L23 29L26 30L23 31L22 34L21 31L18 30L21 29ZM42 27L43 29L46 30L43 31L42 34L41 31L38 30L41 29Z\" stroke=\"none\" fill=\"#ffd34b\"/><path d=\"M22 8V15M18.5 11.5H25.5M40 7V11M38 9H42\"/>",
    "background": "#ffd34b",
    "tier": "Legendary"
  },
  {
    "id": "millennial-mustache",
    "name": "Millennial Mustache",
    "art": "<g stroke-width=\"3.2\"><circle cx=\"20\" cy=\"24\" r=\"9.5\" fill=\"#ffd34b\"/><circle cx=\"44\" cy=\"24\" r=\"9.5\" fill=\"#ffd34b\"/><path d=\"M30 23Q32 21 34 23M8 20H11M53 20H56\"/></g><path d=\"M16 24L20 20M40 24L44 20\" stroke=\"#fff8e7\" stroke-width=\"3\"/><path d=\"M32 41C23 30 16 49 11 43C9 41 10 38 14 38C9 35 5 40 10 46C16 53 28 51 32 46C36 51 48 53 54 46C59 40 55 35 50 38C54 38 55 41 53 43C48 49 41 30 32 41Z\" fill=\"#2339bd\"/>",
    "background": "#fff8e7",
    "tier": "Rare"
  },
  {
    "id": "sir-cracks-a-lot",
    "name": "Sir Cracks-a-Lot",
    "background": "#ffd34b",
    "tier": "Rare",
    "art": "<path d=\"M17 26Q5 29 12 37Q6 45 20 47H44Q58 45 52 37Q59 29 47 26\" fill=\"#fff8e7\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M16 23H48V42L40 52H24L16 42Z\" fill=\"#fff8e7\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M16 24L14 12Q32 4 50 12L48 24Z\" fill=\"#2339bd\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M17 20H47\" fill=\"#ffd34b\" stroke=\"#ffd34b\" stroke-width=\"3\"/><path d=\"M32 10L37 15L32 20L27 15Z\" fill=\"#ffd34b\" stroke=\"none\" stroke-width=\"2.4\"/><path d=\"M20 27L27 29M44 27L37 29\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><circle cx=\"24\" cy=\"32\" r=\"2\" fill=\"#2339bd\" stroke=\"none\"/><circle cx=\"40\" cy=\"32\" r=\"2\" fill=\"#2339bd\" stroke=\"none\"/><path d=\"M23 40H41V52H23Z\" fill=\"#fff8e7\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M24 46H40M29 43V49M35 43V49\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"1.8\"/><path d=\"M32 37C26 31 24 41 17 37Q20 46 32 41Q44 46 47 37C40 41 38 31 32 37Z\" fill=\"#2339bd\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M32 30L35 37H29Z\" fill=\"#ffd34b\" stroke=\"#2339bd\" stroke-width=\"2.4\"/>"
  },
  {
    "id": "the-glow-knight",
    "name": "The Glow Knight",
    "background": "#fff8e7",
    "tier": "Legendary",
    "art": "<path d=\"M9 46Q16 42 14 32Q13 15 30 9Q45 14 45 32L43 47L34 56Q16 55 9 46Z\" fill=\"#2339bd\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M17 34Q18 21 30 18Q43 22 42 34Q39 42 29 43Q20 42 17 34\" fill=\"#fff8e7\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M21 28L27 30M37 28L32 30\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><circle cx=\"25\" cy=\"33\" r=\"2\" fill=\"#2339bd\" stroke=\"none\"/><circle cx=\"34\" cy=\"33\" r=\"2\" fill=\"#2339bd\" stroke=\"none\"/><path d=\"M15 43L30 51L38 45\" fill=\"none\" stroke=\"#ffd34b\" stroke-width=\"2.4\"/><path d=\"M34 50L40 39\" fill=\"#fff8e7\" stroke=\"#2339bd\" stroke-width=\"7\"/><path d=\"M34 50L40 39\" fill=\"#fff8e7\" stroke=\"#fff8e7\" stroke-width=\"3\"/><path d=\"M40 38L52 15\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"9\"/><path d=\"M40 38L52 15\" fill=\"none\" stroke=\"#ffd34b\" stroke-width=\"6\"/><path d=\"M40 38L52 15\" fill=\"none\" stroke=\"#fff8e7\" stroke-width=\"2.3\"/><path d=\"M37 36L45 41\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"4\"/><circle cx=\"36\" cy=\"46\" r=\"4\" fill=\"#fff8e7\" stroke=\"#2339bd\"/><path d=\"M10 21.6v4.8m-2.4 -2.4h4.8\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M41 8v4m-2 -2h4\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"2.4\"/>"
  },
  {
    "id": "naptime-menace",
    "name": "Naptime Menace",
    "background": "#ffd34b",
    "tier": "Rare",
    "art": "<g transform=\"rotate(-9 32 32)\"><circle cx=\"11\" cy=\"35\" r=\"5\" fill=\"#fff8e7\" stroke=\"#2339bd\"/><circle cx=\"53\" cy=\"35\" r=\"5\" fill=\"#fff8e7\" stroke=\"#2339bd\"/><path d=\"M12 34C12 7 52 7 52 34C58 58 6 58 12 34Z\" fill=\"#fff8e7\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M30 20C44 5 22 3 24 12Q25 16 30 13\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M10 27H54M14 27H30C30 41 14 41 14 27ZM34 27H50C50 41 34 41 34 27Z\" fill=\"#2339bd\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M19 32L21 30M39 32L41 30\" fill=\"none\" stroke=\"#fff8e7\" stroke-width=\"2\"/><path d=\"M24 44C22 37 42 37 40 44Q38 49 32 49Q26 49 24 44Z\" fill=\"#ffd34b\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><circle cx=\"32\" cy=\"49\" r=\"5\" fill=\"#fff8e7\" stroke=\"#2339bd\"/><circle cx=\"32\" cy=\"45\" r=\"2.8\" fill=\"#2339bd\" stroke=\"none\"/></g>"
  },
  {
    "id": "slug-life",
    "name": "Slug Life",
    "background": "#fff8e7",
    "tier": "Common",
    "art": "<path d=\"M18 30L15 19M31 30L34 16\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"4\"/><path d=\"M9 42Q8 26 21 25Q34 23 36 35Q40 45 55 41C50 54 10 55 9 42Z\" fill=\"#ffd34b\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><circle cx=\"14\" cy=\"19\" r=\"6\" fill=\"#fff8e7\" stroke=\"#2339bd\"/><circle cx=\"34\" cy=\"16\" r=\"6\" fill=\"#fff8e7\" stroke=\"#2339bd\"/><circle cx=\"12\" cy=\"20\" r=\"2.6\" fill=\"#2339bd\" stroke=\"none\"/><circle cx=\"32\" cy=\"17\" r=\"2.6\" fill=\"#2339bd\" stroke=\"none\"/><path d=\"M15 34Q20 42 27 33M9 46L5 46M45 51H37\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><circle cx=\"32\" cy=\"42\" r=\"1.8\" fill=\"#2339bd\" stroke=\"none\"/><circle cx=\"38\" cy=\"44\" r=\"1.3\" fill=\"#2339bd\" stroke=\"none\"/>"
  },
  {
    "id": "the-can-do-crew",
    "name": "The Can Do Crew",
    "background": "#fff8e7",
    "tier": "Uncommon",
    "art": "<g transform=\"rotate(14 43.5 34)\"><path d=\"M34.5 19h18v4l2 3v21l-2 3h-18l-2-3v-21l2-3Z\" fill=\"#fff8e7\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M34.5 23h18m-18 23h18m-15-28h6\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><circle cx=\"38.5\" cy=\"32\" r=\"1.9\" fill=\"#2339bd\" stroke=\"none\"/><path d=\"M46.5 32l4-1\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M39.5 37q4 6 8 0\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"2.4\"/></g><g transform=\"rotate(-14 20 35)\"><path d=\"M11 20h18v4l2 3v21l-2 3h-18l-2-3v-21l2-3Z\" fill=\"#ffd34b\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M11 24h18m-18 23h18m-15-28h6\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><circle cx=\"15\" cy=\"33\" r=\"1.9\" fill=\"#2339bd\" stroke=\"none\"/><circle cx=\"25\" cy=\"33\" r=\"1.9\" fill=\"#2339bd\" stroke=\"none\"/><path d=\"M16 38q4 6 8 0\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"2.4\"/></g><path d=\"M32 13V7M25 14L22 10M39 14L42 10\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"2.4\"/>"
  },
  {
    "id": "snow-big-deal",
    "name": "Snow Big Deal",
    "background": "#ffd34b",
    "tier": "Common",
    "art": "<g transform=\"rotate(7 32 32)\"><circle cx=\"31\" cy=\"34\" r=\"19\" fill=\"#fff8e7\" stroke=\"#2339bd\"/><path d=\"M16 23Q17 11 30 11Q44 11 46 23Z\" fill=\"#2339bd\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><circle cx=\"30\" cy=\"10\" r=\"5\" fill=\"#fff8e7\" stroke=\"#2339bd\"/><path d=\"M14 21Q31 18 48 21V26H14Z\" fill=\"#fff8e7\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><circle cx=\"23\" cy=\"32\" r=\"2.4\" fill=\"#2339bd\" stroke=\"none\"/><circle cx=\"36\" cy=\"31\" r=\"2.2\" fill=\"#2339bd\" stroke=\"none\"/><path d=\"M29 35L53 37L29 41Z\" fill=\"#ffd34b\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><circle cx=\"20\" cy=\"40\" r=\"1.55\" fill=\"#2339bd\" stroke=\"none\"/><circle cx=\"24\" cy=\"43\" r=\"1.55\" fill=\"#2339bd\" stroke=\"none\"/><circle cx=\"29\" cy=\"44\" r=\"1.55\" fill=\"#2339bd\" stroke=\"none\"/><circle cx=\"34\" cy=\"43\" r=\"1.55\" fill=\"#2339bd\" stroke=\"none\"/><circle cx=\"38\" cy=\"41\" r=\"1.55\" fill=\"#2339bd\" stroke=\"none\"/><path d=\"M20 48Q30 52 42 47L52 44L50 51L43 52Q32 58 20 54Z\" fill=\"#2339bd\" stroke=\"#2339bd\" stroke-width=\"2.4\"/></g>"
  },
  {
    "id": "the-flexecutive",
    "name": "The Flexecutive",
    "background": "#fff8e7",
    "tier": "Uncommon",
    "art": "<path d=\"M21 53L19 44Q8 45 5 38L9 22L15 19L19 25L13 29L12 35Q15 29 23 34L26 31H38L41 34Q49 29 52 35L51 29L45 25L49 19L55 22L59 38Q56 45 45 44L43 53Q32 58 21 53Z\" fill=\"#ffd34b\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M22 19Q23 10 32 11Q42 11 42 20L40 30L35 34H29L24 30Z\" fill=\"#ffd34b\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M22 22L20 13L26 15Q36 6 43 12L41 21L37 17L25 19Z\" fill=\"#2339bd\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><circle cx=\"28\" cy=\"23\" r=\"1.7\" fill=\"#2339bd\" stroke=\"none\"/><circle cx=\"36\" cy=\"23\" r=\"1.7\" fill=\"#2339bd\" stroke=\"none\"/><path d=\"M29 28Q32 30 36 27M20 39L23 44M44 39L41 44\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M29 37H35L33 41L36 49L32 53L28 49L31 41Z\" fill=\"#2339bd\" stroke=\"#2339bd\" stroke-width=\"2.4\"/>"
  },
  {
    "id": "the-driving-crooner",
    "name": "The Driving Crooner",
    "background": "#ffd34b",
    "tier": "Legendary",
    "art": "<path d=\"M6 41V25Q6 18 13 18H39Q45 18 48 24L57 41V46H7Z\" fill=\"#fff8e7\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M11 44Q12 39 20 37L18 25H34L36 31L40 34L36 35Q36 42 31 40V44\" fill=\"#ffd34b\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M18 26L21 34L25 30L26 24\" fill=\"#2339bd\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><circle cx=\"31\" cy=\"31\" r=\"1.8\" fill=\"#2339bd\" stroke=\"none\"/><path d=\"M43 44Q46 36 52 36M48 38L53 44\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"3\"/><path d=\"M8 44H56L51 50H13Z\" fill=\"#2339bd\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M15 47H21\" fill=\"none\" stroke=\"#fff8e7\" stroke-width=\"2\"/><g transform=\"rotate(-12 25 21)\"><path d=\"M13 22L16 11L24 13L32 10L36 22Z\" fill=\"#2339bd\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M16 19H34\" fill=\"none\" stroke=\"#ffd34b\" stroke-width=\"2.4\"/><path d=\"M8 23H41\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"4\"/></g><path d=\"M35 37L47 31\" fill=\"none\" stroke=\"#fff8e7\" stroke-width=\"6\"/><path d=\"M35 37L47 31\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"3.6\"/><path d=\"M44 31L46 34\" fill=\"none\" stroke=\"#ffd34b\" stroke-width=\"1.6\"/><path d=\"M52 29C57 25 49 25 52 21\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"2.4\"/>"
  },
  {
    "id": "fully-loaded-nacho",
    "name": "Fully Loaded Nacho",
    "background": "#fff8e7",
    "tier": "Legendary",
    "art": "<g transform=\"rotate(-7 32 32)\"><path d=\"M8 23Q4 18 11 18H53Q60 18 56 24L35 54Q32 58 29 54Z\" fill=\"#ffd34b\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M10 24Q4 22 9 17L16 16Q18 8 26 13Q32 5 38 12Q45 9 48 16Q59 15 55 23L51 25V32C51 37 45 37 45 32V24Q39 21 36 25L29 24Q25 23 22 26V30Q18 35 16 29V24Z\" fill=\"#fff8e7\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M12 19L17 20M23 16L27 18M44 19H48\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><circle cx=\"25\" cy=\"32\" r=\"2.3\" fill=\"#2339bd\" stroke=\"none\"/><circle cx=\"39\" cy=\"32\" r=\"2.3\" fill=\"#2339bd\" stroke=\"none\"/><path d=\"M28 38Q32 44 36 38\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><circle cx=\"32\" cy=\"48\" r=\"1.4\" fill=\"#2339bd\" stroke=\"none\"/><g transform=\"rotate(27 36 14)\"><ellipse cx=\"36\" cy=\"14\" rx=\"6\" ry=\"9\" fill=\"#ffd34b\"/><ellipse cx=\"36\" cy=\"14\" rx=\"2.5\" ry=\"5\" fill=\"#2339bd\" stroke=\"none\"/></g></g>"
  },
  {
    "id": "frank-on-wheels",
    "name": "Frank on Wheels",
    "background": "#ffd34b",
    "tier": "Rare",
    "art": "<path d=\"M8 35Q1 20 16 20H48Q62 20 56 35Z\" fill=\"#2339bd\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M11 27C16 19 20 33 26 26S36 33 42 26Q46 22 53 27\" fill=\"none\" stroke=\"#ffd34b\" stroke-width=\"3\"/><path d=\"M7 31Q20 34 36 32Q60 28 58 36L56 41H8Q4 39 7 31Z\" fill=\"#fff8e7\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M27 37H37M21 20L25 15H36L42 20Z\" fill=\"#fff8e7\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><path d=\"M31 16V19\" fill=\"none\" stroke=\"#2339bd\" stroke-width=\"2.4\"/><circle cx=\"18\" cy=\"43\" r=\"7\" fill=\"#2339bd\" stroke=\"none\"/><circle cx=\"46\" cy=\"43\" r=\"7\" fill=\"#2339bd\" stroke=\"none\"/><circle cx=\"18\" cy=\"43\" r=\"3\" fill=\"#fff8e7\" stroke=\"none\"/><circle cx=\"46\" cy=\"43\" r=\"3\" fill=\"#fff8e7\" stroke=\"none\"/>"
  }
];
 const gifts=[
  {
    "id": "stinky",
    "name": "Stinky",
    "tier": "Exclusive",
    "background": "#ffd34b",
    "art": "<path d=\"M16 20C8 20 8 10 16 10Q18 5 24 8C30 2 39 4 39 10C47 5 54 13 47 18Q42 21 36 17Q31 14 27 17\" fill=\"#fff8e7\"/><path d=\"M23 12C32 8 35 13 31 18Q28 21 32 25\"/><circle cx=\"15\" cy=\"27\" r=\"8\" fill=\"#2339bd\"/><circle cx=\"49\" cy=\"27\" r=\"8\" fill=\"#2339bd\"/><circle cx=\"15\" cy=\"27\" r=\"4\" fill=\"#fff8e7\" stroke=\"none\"/><circle cx=\"49\" cy=\"27\" r=\"4\" fill=\"#fff8e7\" stroke=\"none\"/><path d=\"M11 39Q16 19 32 20Q48 19 53 39L57 41L53 45L54 48Q32 65 10 48L11 45L7 41Z\" fill=\"#2339bd\"/><path d=\"M23 23Q32 18 41 23Q34 27 34 36C35 41 43 39 51 38Q44 54 32 54Q20 54 13 38C21 39 29 41 30 36Q30 27 23 23Z\" fill=\"#fff8e7\" stroke=\"none\"/><path d=\"M18 34Q21 29 25 34M39 34Q43 29 46 34\" stroke=\"#fff8e7\" stroke-width=\"3\"/><path d=\"M27 41Q32 39 37 41Q35 45 32 45Q29 45 27 41Z\" fill=\"#2339bd\"/><path d=\"M26 47Q32 54 38 47\" stroke-width=\"2\"/><circle cx=\"18\" cy=\"41\" r=\"2.2\" fill=\"#ffd34b\" stroke=\"none\"/><circle cx=\"46\" cy=\"41\" r=\"2.2\" fill=\"#ffd34b\" stroke=\"none\"/>"
  }
];
 const allPresets=[...presets,...packPresets,...gifts];
 function shinySvg(p){const body=p.art.replaceAll("#2339bd","#2a115c");return '<svg viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="32" r="32" fill="#fb199e"/><g transform="translate(3.2 3.2) scale(.9)"><g stroke="#fff8e7" stroke-width="5.4">'+body+'</g><g stroke="#2a115c" stroke-width="2.4">'+body+'</g></g><path fill="#fff8e7" d="M49 7l1.6 4.4L55 13l-4.4 1.6L49 19l-1.6-4.4L43 13l4.4-1.6ZM13 43l1.2 3.8L18 48l-3.8 1.2L13 53l-1.2-3.8L8 48l3.8-1.2Z"/></svg>';}
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function initials(name){const words=String(name||'Player').trim().split(/\s+/).map(w=>[...w].find(c=>/[\p{L}\p{N}]/u.test(c))).filter(Boolean);return (words.length>1?words[0]+words.at(-1):words[0]||'?').toLocaleUpperCase();}
 function photoUrl(value){try{const u=new URL(value,root?.location?.origin||'https://www.playgofigure.com'),base=new URL(root?.GoFigureSocialConfig?.url||'https://aqjekzbyzlfxpvmsjvnx.supabase.co');if(u.protocol==='https:'&&u.origin===base.origin&&/^\/storage\/v1\/object\/sign\/gf-avatars\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/.test(u.pathname))return u.href;if(root?.GoFigureSocialConfig?.demo&&u.origin===root.location.origin&&/^\/demo-avatars\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/.test(u.pathname))return u.href;}catch{}return null;}
 function rarityBadge(preset){
  const tier=esc(preset.tier||'Free');
  return '<span class="store-rarity '+tier+'">'+tier+'</span>';
 }
 function caption(value){
  const preset=value?.kind==='preset'&&allPresets.find(p=>p.id===value.id);
  if(!preset)return '';
  return preset.name+' · '+(preset.tier||'Free')+(packPresets.includes(preset)&&value.shiny===true?' · Shiny':'');
 }
 function render(value,name,extra=''){
  // Anchor the capitals themselves, rather than centering a font's line box.
  const preset=value?.kind==='preset'&&allPresets.find(p=>p.id===value.id),url=value?.kind==='photo'&&photoUrl(value.url),fallback='<span class="avatar-initials"><svg class="avatar-lettering" focusable="false"><text x="50%" y="50%" dy=".35em" text-anchor="middle" fill="currentColor">'+esc(initials(name))+'</text></svg></span>';
  return '<span class="gf-avatar '+esc(extra)+'" aria-hidden="true">'+(preset?(value.shiny===true&&packPresets.includes(preset)?shinySvg(preset):'<svg viewBox="0 0 64 64" fill="none" stroke="#2339bd" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="32" r="32" fill="'+preset.background+'" stroke="none"/>'+preset.art+'</svg>'):url?fallback+'<img src="'+esc(url)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':fallback)+'</span>';
 }
 function bind(host){host.querySelectorAll('.gf-avatar img').forEach(img=>{img.onerror=()=>img.remove();if(img.complete&&!img.naturalWidth)img.remove();});}
 return {presets,packPresets,gifts,allPresets,rarityBadge,caption,initials,photoUrl,render,bind};
});
