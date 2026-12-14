// Legacy four-game UI cases have a fixed date; separate daily-selection and
// guest suites cover the six-game launch and chosen-four behavior explicitly.
const day='2026-12-13',instant=day+'T20:00:00Z';
async function freeze(page){await page.addInitScript(instant=>{const Real=Date;window.Date=class extends Real{constructor(...args){super(...args.length?args:[instant]);}static now(){return new Real(instant).getTime();}};},instant);}
module.exports={day,instant,freeze};
