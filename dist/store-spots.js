// Original in-house shorts. No external ad provider, tracking or client-side credit.
window.GoFigureSpots=(()=>{
// Miniature print campaigns. The last line arrives a few seconds into each spot.
const spots = (() => {
  const ink = 'currentColor', cream = '#fff7dd', gold = '#ffca3f', blue = '#549ff7', tomato = '#ff613d', mint = '#83dba8';
  const path = (d, fill = 'none', attrs = '') => `<path d="${d}" fill="${fill}" ${attrs}/>`;
  const box = (x,y,w,h,r,fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const oval = (x,y,rx,ry,fill,attrs='') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${attrs}/>`;
  const dot = (x,y,r,fill=ink) => oval(x,y,r,r,fill);
  const group = (attr,body) => `<g ${attr}>${body}</g>`;
  const move = (x,y,body,rotation=0,scale=1) => group(`transform="translate(${x} ${y}) rotate(${rotation}) scale(${scale})"`,body);
  const animate = (name,body) => group(`class="${name}"`,body);
  const repeat = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
  const text = (x,y,size,label,fill=ink) => `<text x="${x}" y="${y}" text-anchor="middle" font-weight="900" fill="${fill}" stroke="none" font-size="${size}">${label}</text>`;
  const face = (x,y,angle=0,s=1) => move(x,y,animate('blink',oval(-9,0,1.6,4,ink)+oval(9,0,1.6,4,ink))+path('M-6 9q6 7 12-1'),angle,s);
  const glint = (x,y,s=1) => move(x,y,animate('twinkle',path('M0-14Q1-1 11 0Q1 1 0 14Q-1 1-11 0Q-1-1 0-14Z',cream)),0,s);
  const shade = (x=150,y=198,w=82) => oval(x,y,w,6,ink,'stroke="none"');
  const letter = move(0,0,box(-26,-17,52,34,2,cream)+path('M-25-15L0 4 25-15'),-8);
  // Project one identical 86 × 86 pattern onto each of the three die faces.
  const diePips = matrix => group('stroke="none" transform="matrix('+matrix+')"',
    repeat(6,i=>dot(i<3?22:64,20+(i%3)*23,7.6)));
  const bubbles = repeat(4,i=>move([62,215,244,47][i],[107,38,80,65][i],animate('bob',dot(0,0,[8,10,5,4][i],cream))));
  const notes = (x,y,a) => move(x,y,animate('bob',path('M0 0v-28l20-5v28M0-22l20-5')+oval(-5,0,6,4,ink)+oval(15,-5,6,4,ink)),a);
  const sock = path('M-28-62H32V27Q32 57 4 58H-47C-85 58-83 15-54 11L-28 7Z',cream)+path('M-28-46H32V-34H-28Z',tomato)+path('M-28-26H32M-51 11Q-34 35-48 58M32 20Q-4 20 3 58', 'none')+face(1,-9);
  return [
    ['Pocket Bread','For the walk home from the bakery.','Fits most pants.','#ffb697','#40271d','slab',
      shade(150,197,76)+move(150,17,animate('tilt',
        path('M-24 128L-24 22C-24-12 24-12 24 22V128Z',gold)+
        path('M-19 29l28-12M-15 46l34-15M-18 61l32-13')+face(1,77,0,.92)
      ),19)+path('M75 114H224L216 166L150 202L84 166Z',blue)+path('M75 128h148M88 135l5 25 57 31 57-31 4-25','none','stroke-dasharray="5 5"')+box(171,127,27,14,0,tomato)+dot(89,121,3,gold)+dot(210,121,3,gold)+glint(78,71)+glint(213,31,.8)],
    ['Decaf Alarm','Wake up when you’re ready.','Snooze is the only button.','#a8c8ff','#19215a','soft',
      shade()+path('M107 162l-13 30h12l14-20M193 162l13 30h-12l-14-20',gold)+
      animate('tilt',path('M150 50V21M140 21h20M103 72L82 45M196 72l22-26')+
        move(87,47,path('M-28 0A28 24 0 1 1 28 0Z',tomato),-38)+move(213,47,path('M-28 0A28 24 0 1 1 28 0Z',tomato),38)+
        dot(150,110,73,gold)+dot(150,110,62,cream)+repeat(12,i=>move(150,110,path('M0-52v6'),i*30))+
        path('M116 101q9 12 18 0M166 101q9 12 18 0M143 130q7 6 14 0')+dot(150,110,3))+
        animate('bob',text(244,98,19,'z')+text(261,77,26,'Z'))],
    ['Rent-a-Pigeon','Send a text with eye contact.','Read receipts on your windshield.','#fbe972','#20224d','heavy',
      shade(149,194,86)+path('M164 160l-4 27h12m-37-26-5 25h10')+
      animate('bob',path('M80 141L22 119L52 156L103 157',blue)+path('M69 142C105 100 155 116 151 63C145 8 221 4 217 57C210 97 241 120 201 155Q156 190 69 142Z','#9bb6ea')+
        path('M149 73q37 21 67 1l4 18q-33 23-75 0Z',mint)+
        path('M61 125q40-26 92-16q39 8 7 31q-47 25-99-15Z',cream)+path('M84 114l10 18m6-22 11 20')+
        dot(194,47,10,cream)+dot(197,47,3)+path('M216 52l25 8-27 7Z',tomato)+move(246,83,animate('tilt',letter)))],
    ['The Chair','For clothes that aren’t quite dirty.','Also available in a floor model.','#ffc0d0','#451633','soft',
      shade()+path('M91 128l-6 62h11l9-62M212 128l6 62h-11l-9-62M98 119L85 35Q81 15 102 15H198Q219 15 215 35L202 119Z',gold)+
      box(74,116,152,19,7,'#ff833c')+path('M107 31l10 73m74-73-10 73M135 31l3 73m27-73-3 73')+
      animate('tilt',path('M115 38l24-12q9 19 25 0l24 12 23 63-23 8-11-27 3 43h-60l3-43-11 25-22-8Z',mint)+path('M118 42l5 40M185 41l-8 41M124 115h53')+face(150,68))+
      path('M124 122q10-17 62 1l5 55h-26l-10-33-5 36h-30Z',blue)+path('M120 172h30m14-3h26')+glint(57,64,.85)],
    ['Emergency Olive','In case of martini, break glass.','One olive. Use it wisely.','#f77d61','#47170e','heavy',
      shade(150,202,78)+box(70,12,160,185,9,tomato)+box(82,24,136,160,3,cream)+
      move(150,104,animate('tilt',path('M0-77V75')+oval(0,0,38,50,'#bad052')+oval(0,-33,22,13,tomato)+face(0,0)),28)+
      path('M95 55l16-17m-14 31 28-31m54 132 25-27m-10 28 10-11','none','stroke="#ffbd86"')+glint(225,50,1.2)+glint(70,147,.8)],
    ['Slow Mail','For birthday cards you forgot to send.','We’ll aim for next year.','#a3e1b9','#083d35','slab',
      shade(151,185,110)+animate('slide',
       path('M34 168Q135 149 171 127L188 87C210 70 224 94 220 113C218 131 236 140 225 153Q209 176 180 176H54Z',gold)+
       path('M196 94l1-33m17 32 15-30')+dot(197,59,10,cream)+dot(230,60,10,cream)+dot(200,59,2)+dot(233,60,2)+path('M201 111q8 8 14-1')+
       dot(122,105,54,tomato)+path('M99 154C46 94 132 42 152 98C172 153 90 145 111 103Q121 86 132 106')+move(123,43,animate('tilt',letter),14))+
       path('M40 113h-18m29 13H12m31 13H25')],
    ['Pocket Rain','Cancel plans with confidence.','“It’s really coming down over here.”','#a5d7f8','#1d3568','soft',
      shade(150,199,65)+path('M96 124h106v59H96Z',cream)+path('M76 133l73-53 73 53Z',tomato)+box(137,148,24,35,1,gold)+box(107,146,16,16,0,blue)+box(174,146,16,16,0,blue)+
      animate('rain',repeat(10,i=>path(`M${75+i*17} ${i%2?84:71}l-6 12`)))+
      animate('slide',path('M81 72C41 68 54 28 94 36Q113-10 157 24Q199 2 210 40C254 29 253 72 220 72Z',cream)+face(151,41))],
    ['Crumb Club','Straight from the bottom of the bag.','We take out every whole chip.','#ffda66','#482309','slab',
      shade()+move(145,104,animate('tilt',path('M-62-82H62Q46-16 62 81H-62Q-46 0-62-82Z',tomato)+path('M-59-68H59M-59 67H59')+
      oval(0,0,46,53,cream)+path('M-28 18l20-46q5-8 11 0l26 46Z',gold)+face(-1,0,0,.75)+text(1,38,10,'CRUMBS')), -11)+
      animate('bob',repeat(7,i=>move([53,59,42,235,245,257,228][i],[77,108,125,70,143,116,161][i],path('M-5 5L0-6 8 4Z',cream),i*36)))],
    ['Lefty’s','Socks sold individually.','Your dryer was going to do it anyway.','#ff9875','#34203d','soft',
      shade(152,200,65)+path('M14 23q125 46 272 0')+
      move(143,113,animate('tilt',sock),-10,1.15)+move(141,41,box(-6,-19,12,37,2,gold)+path('M-6 0H6'),12)+glint(60,64)+glint(222,127,1.2)],
    ['Extra Sunday','Two Sundays. Same weekend.','Monday is appealing the decision.','#bdb4fb','#2c1852','heavy',
      shade()+move(119,110,box(-65,-62,130,124,6,cream)+box(-65,-62,130,33,5,blue)+text(0,-38,19,'SUN')+text(0,27,65,'21'),-13)+
      move(180,112,animate('tilt',box(-65,-62,130,124,6,cream)+box(-65,-62,130,33,5,tomato)+text(0,-38,19,'SUN')+text(0,31,62,'21')+path('M-35-72v19M35-72v19M-16 43q16 12 32 0')),10)+glint(233,26)+glint(41,135,.8)],
    ['Château Tap','Water from a very nice sink.','Bottled upstairs.','#ade7de','#0a3d43','soft',
      shade(154,198,59)+animate('bob',path('M130 22h40v37q0 12 15 23q12 8 12 30v64q0 9-9 9h-76q-9 0-9-9v-64q0-22 12-30q15-11 15-23Z',blue)+
      box(126,11,48,19,4,gold)+box(103,92,94,68,1,cream)+text(150,116,15,'EAU DE')+text(150,143,30,'TAP')+path('M115 83l14-13','none','stroke="white"'))+glint(188,52,.85)+glint(76,90)+bubbles],
    ['Air Guitar','Now available left-handed.','Case sold separately.','#ffb5d7','#361b56','heavy',
      shade(135,198,63)+move(139,117,animate('tilt',path('M-12-67Q-68-88-47-30Q-42-13-54-3C-126 68 20 99 42 50C58 7 11 1 27-25Q44-64 10-50V-112H-10V-54Z','none','stroke-dasharray="5 7"')+
      path('M-11-111l-3-22h28l-3 22M-16-124h-5m37-3h5M-17 28h34','none','stroke-dasharray="5 5"')+oval(0,3,18,18,'none','stroke-dasharray="4 6"')),41,.93)+notes(49,72,-20)+notes(227,154,17)+glint(132,38,.8)],
    ['Hold Music','All your favorite songs. Almost.','You’re still number 14 in line.','#ffcc7c','#3e1c22','slab',
      shade(150,194,97)+path('M51 160L92 86V64H114V84H186V64H208V86L249 160V179H51Z',tomato)+
      oval(150,132,49,39,cream)+repeat(10,i=>dot(150+36*Math.sin(i*.6283),132+28*Math.cos(i*.6283),6,tomato))+face(150,129,0,.8)+
      animate('shake',path('M62 70C42 10 258 10 238 70L193 67L188 53Q150 44 112 53L107 67Z',tomato)+box(55,62,57,16,7,cream)+box(188,62,57,16,7,cream))+
      notes(31,91,-20)+notes(253,48,21)],
    ['Ripe Now','The eleven-second avocado.','You missed it.','#e8e66c','#293d12','soft',
      shade(150,203,72)+animate('tilt',path('M89 98Q103 74 111 42C125-7 175 2 188 40Q200 79 216 111C260 231 31 221 89 98Z','#568345')+
      path('M99 102Q115 65 121 45C134 8 167 14 179 45Q190 83 205 114C238 211 54 205 99 102Z','#d1eb80','class="ripen"')+
      dot(150,134,37,'#bc5832')+oval(139,121,8,5,'#ffaf66','stroke="none"')+face(149,66,0,1.24))+
      glint(78,57,1.3)+glint(232,89,.9)],
    ['Tiny Fork','One pea. A whole lunch hour.','Comes with a smaller fork for dessert.','#92dacf','#112f50','slab',
      shade(150,199,65)+move(150,108,animate('tilt',path('M-10 83L-6 11Q-35 4-31-22L-27-76H-17L-14-23H-6L-5-76H5L6-23H14L17-76H27L31-22Q35 4 6 11L10 83Z',cream)+
      dot(0,-64,35,'#b4e764')+face(0,-65,0,1.18)),18)+glint(84,90,1.3)+glint(207,131,.85)],
    ['Guest Soap','For display purposes only.','Please use the soap under the sink.','#ffc2d5','#5a2144','soft',
      shade(150,196,98)+oval(150,166,105,23,blue)+oval(150,161,105,21,cream)+
      animate('bob',move(150,114,box(-77,-43,154,92,30,'#f57489')+box(-77,-54,154,87,30,'#ffaeba')+oval(0,-10,58,31,cream)+text(0,-1,28,'SOAP'),-7))+
      bubbles+glint(103,30,1.2)+glint(222,144,.9)],
    ['Backup Cake','For when the first cake was for everyone.','Serves one if you keep quiet.','#f7a5bc','#47213e','slab',
      shade(150,194,104)+oval(150,171,109,22,cream)+
      path('M62 92H238V157C237 189 63 189 62 157Z',gold)+path('M62 142c0 32 176 32 176 0v9c0 32-176 32-176 0Z',cream)+
      path('M62 92C62 60 238 60 238 92v22c-4 18-23 12-25 1-15 21-30 23-35 2-7 10-15 12-23 2-12 14-26 13-32-1-6 25-30 26-32-4-14 16-29 7-29-3Z','#ff7b91')+
      oval(150,88,88,21,cream)+box(143,41,14,47,2,blue)+path('M143 57l14-8m-14 22 14-8m-14 22 14-8')+
      animate('tilt',path('M151 40q-20-3-2-34 21 31 2 34Z',tomato))+glint(94,48)+glint(221,41,.8)+face(150,139,0,1.1)],
    ['Office Fern','A manager who gives you room to grow.','Still needs you in on Friday.','#f6dc85','#183e33','soft',
      shade(150,197,54)+animate('tilt',
        repeat(7,i=>move(150,117,path('M0 0Q-43-54 0-102Q43-54 0 0Z',i%2?mint:'#51b37e')+path('M0-7V-76M0-51l-10-12M0-41l10-12'),(i-3)*26,i%2?.88:1)))+
      path('M94 111H206L190 192H110Z',cream)+box(86,103,128,22,4,'#ff9958')+
      face(150,139,0,.83)+path('M130 163l20 6 20-6v18l-20-7-20 7Z',tomato)+dot(150,171,4,gold)],
    ['Moon Valet','We park your car where there’s space.','Allow three days for pickup.','#9fb8fc','#19294d','heavy',
      path('M36 188Q145 103 264 188Q149 218 36 188Z',cream)+oval(171,170,29,8,'#9fb8fc')+oval(98,180,15,5,'#9fb8fc')+glint(65,45)+glint(258,103,1.05)+glint(157,20,.8)+
      move(152,91,animate('bob',path('M-79 20l6-34 29-7 20-30H29L59-14 80-8 85 20Z',tomato)+path('M-29-17l13-25H0v25ZM9-42H25l22 25H9Z',cream)+
        dot(-48,19,17,ink)+dot(50,19,17,ink)+dot(-48,19,7,cream)+dot(50,19,7,cream)+path('M12-6h8M71 0h10')), -13)],
    ['Lucky Roll','For people who hate losing at board games.','All six sides are sixes.','#91e3cb','#213559','slab',
      shade(150,198,63)+move(150,100,animate('tilt',
        path('M-9-81Q0-86 9-81L65-48Q74-43 74-33V33Q74 43 65 48L9 81Q0 86-9 81L-65 48Q-74 43-74 33V-33Q-74-43-65-48Z',cream)+
        path('M0 0L72-41Q74-38 74-33V33Q74 43 65 48L9 81Q4 84 0 84Z',tomato,'stroke="none"')+
        path('M-72-41Q-70-45-65-48L-9-81Q0-86 9-81L65-48Q70-45 72-41L0 0Z',gold,'stroke="none"')+
        path('M-72-41L0 0 72-41M0 0V84M-9-81Q0-86 9-81L65-48Q74-43 74-33V33Q74 43 65 48L9 81Q0 86-9 81L-65 48Q-74 43-74 33V-33Q-74-43-65-48Z')+
        diePips('.86 .5 -.86 .5 0 -86')+diePips('.86 .5 0 1 -74 -43')+diePips('.86 -.5 0 1 0 0')
      ),-8)+glint(50,77)+glint(241,49,.82)+glint(233,156,.58)],
    ['Room Temp','Coffee the way you end up drinking it.','We made it this morning.','#e8c0fa','#41204a','heavy',
      shade(146,188,86)+oval(148,163,110,23,cream)+path('M201 66C292 38 277 153 203 131V113C251 127 265 72 205 85Z',tomato)+
      path('M66 55H216V121Q215 173 141 173Q66 173 66 121Z',tomato)+oval(141,55,75,21,cream)+oval(141,60,62,13,'#97543b')+
      path('M109 107h20m24 0h20m-42 24h21')+animate('bob',text(246,40,20,'z')+text(265,26,23,'Z'))],
    ['Goldfish Law','We’ll fight your parking ticket.','Remind us what happened.','#96d3fb','#152d5a','soft',
      shade(145,194,62)+animate('bob',path('M96 96L41 57Q56 100 41 140L96 113Z',tomato)+
      path('M119 58Q146 13 171 56M121 147L162 134Q143 179 121 147Z',gold)+oval(152,103,76,54,'#ff9943')+
      path('M91 81q14 8 0 18m10-4q15 8 0 18m43-54q-24 34-8 71')+dot(166,89,16,cream)+dot(207,89,16,cream)+path('M182 88h9')+dot(172,89,4)+dot(212,89,4)+
      path('M193 119q7 5 14-2M140 155l34-2-9 13 9 11-19 12-16-14 12-10Z',tomato))+
      dot(244,103,5,cream)+dot(260,81,9,cream)+glint(240,35,.9)],
    ['Spare Minute','Time for one more thing.','There it goes.','#ffc1a0','#512c35','slab',
      shade(150,202,77)+move(150,105,animate('tilt',
        path('M-52-80C-53-22-5-19-5 0S-53 22-52 80H52C53 22 5 19 5 0S53-22 52-80Z',cream)+
        path('M-42-48H42L0-8ZM-50 80Q0 13 50 80Z',gold)+
        animate('rain',path('M0 4v29','none','stroke-dasharray="2 8"'))+box(-67,-90,134,14,3,blue)+box(-67,76,134,14,3,blue)),-4)+glint(60,68)+glint(239,137)],
    ['Fancy Ice','Water with corners.','Enjoy before it becomes tap.','#79cce7','#102b59','soft',
      oval(152,184,109,15,cream)+move(149,100,animate('tilt',
        path('M-68-51L25-79 73-41V53L-19 81-68 47Z',cream)+path('M-19-15L73-41V53L-19 81Z','#a3dafa')+
        path('M-68-51L-19-15V81M-52-50L13-69M-7 3l17-5','none')+face(24,12,-12,1.3)),9)+glint(57,43)+glint(242,131,1.2)+glint(207,22,.65)],
    ['Long Dogs','Our dogs are two blocks long.','The back half is still at home.','#ffcd6e','#512327','heavy',
      shade(149,175,119)+animate('tilt',path('M57 106Q26 104 30 71Q37 89 59 88',tomato))+
      animate('bob',path('M56 87H197V64Q198 27 235 35Q252 38 254 59H282Q282 84 260 86H245V124Q245 143 230 143H65Q24 138 39 102Q43 93 56 87Z','#d87e45')+
        path('M216 46Q192 43 182 81Q181 108 204 98Q219 92 216 46Z','#ab4e3d')+dot(241,54,3)+dot(279,59,5)+path('M244 75q7 8 18 10M216 96H245V108H214Z',blue)+
        path('M55 138v21h19v-7h-7v-12M213 140v19h19v-7h-7v-12','#d87e45'))+path('M117 62h33m-58 9h36M58 63h16')],
    ['Decoy Fries','For the person who said they didn’t want fries.','Keep your real fries somewhere safe.','#f5b1b8','#58211e','slab',
      shade(150,197,70)+animate('tilt',repeat(7,i=>move(150+(i-3)*15,67,box(-8,-44+(i%3)*10,16,93,2,gold),(i-3)*6)))+
      path('M75 81Q150 127 225 81L208 189H92Z',tomato)+oval(150,144,40,31,cream)+face(150,140,0,1.25)+glint(56,52)+glint(247,119,1.2)],
    ['The Cloud','We keep all your files up here.','They’re getting a little damp.','#b8bef8','#1c2560','soft',
      animate('rain',repeat(8,i=>path(`M${70+i*24} ${i%2?128:115}l-9 20`)))+
      animate('slide',path('M61 105C4 90 47 34 83 51Q108 0 157 36Q202 6 220 55C271 42 288 111 223 109Z',cream)+face(144,62))+
      move(146,149,box(-49,-45,98,92,6,blue)+box(-29,-45,58,32,2,cream)+box(7,-43,12,26,0,ink)+box(-33,3,66,44,1,gold)+path('M-18 17H19M-18 29H11'),11)],
    ['Big Fan','Someone to cheer when you fold laundry.','That fitted sheet was incredible.','#9ce7b6','#133f3c','heavy',
      shade(150,198,74)+box(137,116,26,67,4,gold)+box(96,176,108,15,6,tomato)+dot(150,88,74,cream)+
      move(150,88,animate('spin',repeat(4,i=>move(0,0,path('M0 0C-92-35-3-103 0-28Q2-14 0 0Z',blue),i*90))))+
      dot(150,88,23,gold)+face(150,84,0,.8)+path('M56 93H29m31-18-23-9m23 45-23 9M244 93h27m-31-18 23-9m-23 45 23 9')],
    ['Good Scissors','For cutting absolutely nothing.','Ask your mother first.','#98c7ff','#202752','slab',
      shade(150,201,77)+move(150,103,
        repeat(2,i=>move(0,0,animate(i?'snip':'tilt',path('M-9 40V-97Q9-92 9-45V40Z',cream)+oval(0,63,22,29,tomato)+oval(0,63,11,17,'#98c7ff')),i?30:-30))+
        dot(0,0,9,gold),22)+glint(72,91)+glint(246,72,.9)],
    ['Traffic Jam','An hour of traffic in every jar.','Now with real honking.','#fdae8c','#4b1825','soft',
      shade(150,197,80)+animate('shake',box(82,47,136,142,23,tomato)+box(77,29,146,32,6,gold)+repeat(11,i=>path(`M${90+i*12} 36v17`))+
        box(82,89,136,73,0,cream)+path('M101 135V120H118L132 103H162L179 120H199V135Z',blue)+dot(122,136,9)+dot(178,136,9)+path('M138 112h20'))+
        path('M56 100H23m37-14L35 73m25 42-25 12M244 100h33m-37-14 25-13m-25 42 25 12')],
    ['Party Bat','One guest who’ll hang around.','We’ll pick him up in the morning.','#baa9fa','#2a154c','heavy',
      path('M35 22H265M135 23l11 34m19-34-11 34')+
      move(150,98,animate('tilt',
        path('M-17-27Q-76-72-124-11Q-89-13-82 20Q-51 9-35 41L0 18L35 41Q51 9 82 20Q89-13 124-11Q76-72 17-27Z','#8c68df')+
        path('M-35 8L-47 55L-20 44Q0 55 20 44L47 55L35 8Q35-48 0-48Q-35-48-35 8Z','#664cc4')+
        dot(-13,19,7,cream)+dot(13,19,7,cream)+dot(-12,19,2)+dot(14,19,2)+path('M-8 4Q0-5 8 4')+
        path('M-17 48H19L5 98Z',gold)+dot(5,98,6,tomato)))+glint(65,147)+glint(220,51,.7)],
    ['Fresh Start','For people who change their minds.','98% eraser.','#fbd56e','#462132','slab',
      shade(150,201,62)+move(151,101,animate('tilt',
        box(-30,-97,60,130,13,'#fa8faf')+face(0,-42,0,1.3)+box(-32,18,64,23,1,cream)+path('M-32 26H32M-32 34H32')+
        path('M-29 41H29V57L0 105L-29 57Z',gold)+path('M-29 57H29L0 105Z',cream)+path('M-9 90H9L0 105Z',ink)),26)+glint(68,89)+glint(226,129)],
    ['Lawn Shark','We’ll take care of your yard.','Please keep off the grass.','#b3e588','#103634','heavy',
      animate('slide',path('M60 143Q156 96 132 20Q217 57 207 143Z','#7fb6d5')+path('M169 97l8 21m5-26 8 21')+
        path('M93 127Q120 101 123 72','none','stroke="#fff7dd"'))+
      repeat(3,i=>move(i*9,147+i*18,path('M23 0h252M38 0l-6-10m34 10 6-12m19 12-5-11m38 11 6-13m30 13-4-11m42 11 6-14m31 14-9-13')))+
      glint(74,68)+glint(240,53,.75)],
    ['Mild Sauce','For people who think ketchup is spicy.','Contains a picture of a pepper.','#ffd998','#582125','soft',
      shade(150,199,56)+animate('shake',path('M131 39H169V68Q198 80 198 105V178Q198 191 185 191H115Q102 191 102 178V105Q102 80 131 68Z',tomato)+box(127,16,46,30,4,mint)+
       box(102,99,96,66,1,cream)+path('M129 118C159 119 140 149 177 143Q124 165 129 118Z',tomato)+path('M132 120q-2-10-12-10'))+glint(85,55)+glint(223,84,.8)],
    ['Open Book','The book club for busy people.','This month we read the menu.','#f7abc7','#462145','slab',
      shade(150,188,105)+animate('bob',
        path('M150 61Q106 29 38 47V166Q105 154 150 177Q195 154 262 166V47Q194 29 150 61Z',tomato)+
        path('M150 60Q106 23 47 33V151Q104 140 150 170Q196 140 253 151V33Q194 23 150 60Z',cream)+
        path('M150 60V170M67 65H119M67 78H106M181 65H235M187 78H222M67 92H93M194 92H233')+
        face(102,111,-4)+face(198,111,4)+path('M135 51L119 44V97L127 89L135 97Z',gold))+glint(174,24,.7)],
    ['Big Finish','Confetti for small accomplishments.','You made it to the fine print.','#94d8f6','#24235a','heavy',
      shade(129,199,69)+move(118,130,animate('tilt',
        path('M-43-43H43L0 80Z',gold)+path('M-32-13H32L25 6H-25ZM-19 26H19L13 44H-13Z',tomato)+oval(0,-43,43,12,ink)),41)+
        animate('bob',path('M163 74Q169 49 196 44Q226 41 226 21M141 68l-8-30m56 53 46-10M194 106q41-3 35 28')+
        repeat(10,i=>move([67,78,114,161,203,246,267,181,227,47][i],[80,32,51,18,69,52,124,141,161,142][i],box(-4,-6,8,13,0,i%2?tomato:gold),i*37)))+glint(103,92)+glint(257,92,.9)]
  ];
})();

const bonus=15, duration=15000;
const playIcon='<svg width="28" height="26" viewBox="0 0 28 26" fill="none" aria-hidden="true"><path d="M1 4H27V22H1Z" stroke="currentColor" stroke-width="2"/><path d="M11 8L19 13L11 18Z" fill="currentColor"/></svg>';
function adOffer(){
  return `<button class="earn" data-earn>${playIcon}<span>Watch an ad <small>15 sec</small></span><b>+${bonus} XP</b></button>`;
}
function poster(i, live=false){
  const [title,tag,extra,bg,fg,font,drawing]=spots[i];
  return `<div class="poster ${font}" style="background:${bg};color:${fg}">
  <strong ${live?'id="spot-name"':''}>${title}</strong>
  <svg viewBox="0 0 300 214" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="3.5">${drawing}</svg>
  <div class="joke">${tag}</div><div class="punch">${extra}</div></div>`;
}

function playSpot(root,update,complete){
  root.classList.remove('tagged');
  let elapsed=0, previous=performance.now(),frame;
  function end(){
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange',visibility);
  }
  function visibility(){
    cancelAnimationFrame(frame);
    if(!document.hidden){previous=performance.now();frame=requestAnimationFrame(tick);}
  }
  function tick(){
    if(document.hidden)return;
    const now=performance.now();
    elapsed=Math.min(duration,elapsed+now-previous);
    previous=now;
    update(elapsed);
    if(elapsed>=duration){end();complete();}
    else frame=requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange',visibility);
  visibility();
  return end;
}

function play(root,stop,complete){
  // Roll independently on each view, including consecutive repeats.
  const i=Math.floor(Math.random()*spots.length);
  const punchAt=spots[i][0]==='Ripe Now'?11000:5500;
  root.innerHTML=`<header class="controls"><b>Ad break</b><span role="timer">15s</span><button class="close" aria-label="Close ad without XP">×</button></header>
    <div class="track"><div></div></div>${poster(i,true)}
    <footer>Watch to the end for +${bonus} XP</footer>`;
  const close=root.querySelector('button');
  close.onclick=stop;
  close.focus({preventScroll:true});
  root.scrollIntoView({block:'center',behavior:'instant'});
  const countdown=root.querySelector('[role=timer]'),bar=root.querySelector('.track div');
  return playSpot(root,elapsed=>{
    countdown.textContent=Math.ceil((duration-elapsed)/1000)+'s';
    bar.style.transform='scaleX('+elapsed/duration+')';
    if(elapsed>=punchAt)root.classList.add('tagged');
  },complete);
}
function receipt(balance,amount=bonus,summary=''){
  return `<section class="receipt"><div class="medal" aria-hidden="true">
      <svg viewBox="0 0 160 116" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="3">
      <g class="rays"><path d="M19 53H4m18-16L9 29m30-8-9-13m-8 70L9 85m28 9-8 12M141 53h15m-18-16 13-8m-30-8 9-13m8 70 13 7m-28 9 8 12"/></g>
      <g class="coin"><circle cx="80" cy="57" r="46" fill="var(--accent)"/><circle cx="80" cy="57" r="39" stroke-width="1.5"/><text fill="currentColor" stroke="none" font-size="34" font-weight="900" x="80" y="69" text-anchor="middle">XP</text></g></svg>
      </div><h2 tabindex="-1">+${amount} XP</h2>
    ${summary?`<p class="summary">${summary}</p>`:''}
    <p>You have <b>${balance} XP</b> to spend.</p>
    <button class="store-primary" data-view="shop">Back to store</button></section>`;
}
return {adOffer,play,receipt,bonus};
})();
