// Hand-written buying guides. `published` and `updated` are the real dates of the text (change `updated` only
// when the text itself changes: these dates go into the Article markup, and a date that moves every day is a false signal).
// Hand-written buying guides. `links(path)` turns a site path into a URL; collection links are only
// rendered when that collection page exists (`has(path)`).
export const GUIDES = [
  {
    slug: 'bjj-gi-size-chart',
    published: '2026-12-03',
    updated: '2026-12-23',
    title: 'BJJ Gi Size Chart: Interactive Size & Shrinkage Calculator (A0-A6, F1-F5, Kids)',
    h1: 'BJJ gi size chart',
    desc: 'Interactive BJJ gi size & shrinkage calculator by height and weight for men (A0-A6), women (F1-F5) and kids, plus L, H, and IBJJF sleeve rules.',
    faqs: [
      ['What BJJ gi size should I buy if I am between two sizes?', 'If the gi is 100% cotton and not pre-shrunk, buy the larger size because warm washes shrink sleeves and pants by 3 to 5%. If you are tall and lean, pick an L cut (e.g. A2L); if broader, pick an H cut (e.g. A2H).'],
      ['How much does a BJJ gi shrink in the wash?', 'Most untreated pearl weave cotton gis shrink 3 to 5% in hot water or a tumble dryer, mostly in sleeve and pant length. Cold wash and hang dry keeps shrinkage under 1%.'],
      ['What is the IBJJF sleeve length rule for BJJ gis?', 'With both arms extended straight forward, the gi jacket cuff must reach within 5 cm of your wrist bone and allow at least 7 cm of grip opening inside the sleeve.']
    ],
    body: ({ link }) => `
<p class="lead">Gi sizes are not standardised: an A2 from one brand can fit like an A1 from another. Dial in your exact cut and washing routine with our 3D simulator below, then check the full size tables.</p>
<div data-guide-lab="bjj-gi-sizer"></div>
<h2>Adult gi sizes (approximate)</h2>
<div class="table-wrap"><table class="spec">
<thead><tr><th>Size</th><th>Height</th><th>Weight</th></tr></thead>
<tbody>
<tr><td>A0</td><td>150–163 cm (4'11"–5'4")</td><td>45–60 kg (100–130 lb)</td></tr>
<tr><td>A1</td><td>160–173 cm (5'3"–5'8")</td><td>55–72 kg (120–160 lb)</td></tr>
<tr><td>A2</td><td>170–183 cm (5'7"–6'0")</td><td>68–86 kg (150–190 lb)</td></tr>
<tr><td>A3</td><td>178–190 cm (5'10"–6'3")</td><td>80–100 kg (175–220 lb)</td></tr>
<tr><td>A4</td><td>185–196 cm (6'1"–6'5")</td><td>95–115 kg (210–255 lb)</td></tr>
<tr><td>A5</td><td>190–200 cm (6'3"–6'7")</td><td>110–130 kg (240–285 lb)</td></tr>
<tr><td>A6</td><td>196 cm+ (6'5"+)</td><td>125 kg+ (275 lb+)</td></tr>
</tbody></table></div>
<p>${link('/gis/size-a1/', 'A1 gis')} · ${link('/gis/size-a2/', 'A2 gis')} · ${link('/gis/size-a3/', 'A3 gis')} · ${link('/gis/size-a4/', 'A4 gis')}</p>
<h2>Women's gi sizes (approximate)</h2>
<div class="table-wrap"><table class="spec">
<thead><tr><th>Size</th><th>Height</th><th>Weight</th></tr></thead>
<tbody>
<tr><td>F1 / W1</td><td>150–160 cm (4'11"–5'3")</td><td>45–55 kg (100–120 lb)</td></tr>
<tr><td>F2 / W2</td><td>157–167 cm (5'2"–5'6")</td><td>52–64 kg (115–140 lb)</td></tr>
<tr><td>F3 / W3</td><td>165–175 cm (5'5"–5'9")</td><td>62–75 kg (135–165 lb)</td></tr>
<tr><td>F4 / W4</td><td>172–182 cm (5'8"–6'0")</td><td>72–88 kg (160–195 lb)</td></tr>
</tbody></table></div>
<p>${link('/gis/women/', "All women's gis")}</p>
<h2>What do L, H, S and F mean?</h2>
<ul>
<li><strong>L (long)</strong>: longer sleeves and pants for taller, slimmer athletes, e.g. A2L.</li>
<li><strong>H (heavy)</strong>: wider jacket and pants for heavier athletes of the same height, e.g. A2H.</li>
<li><strong>S (short)</strong>: shorter sleeves and pants.</li>
<li><strong>F</strong>: either "fitted" or "female" depending on the brand. Check the product page.</li>
</ul>
<h2>Shrinkage</h2>
<p>Most cotton gis shrink 3–5% after the first hot wash, mostly in sleeve and pant length. Pre-shrunk gis shrink far less. Wash cold and hang dry to keep the fit you bought. If you are between two sizes and the gi is not pre-shrunk, take the larger size.</p>
<h2>IBJJF sleeve rule</h2>
<p>For IBJJF competitions the jacket sleeve must reach within 5 cm of your wrist with your arm stretched forward. If you compete, don't size down too far.</p>
<h2>Kids sizes</h2>
<p>Kids sizes usually run M000 (around 3 years old) to M4 (around 14 years old), though some brands use K, C or Y codes. ${link('/gis/kids/', 'See kids gis')}.</p>`,
  },
  {
    slug: 'how-to-choose-a-bjj-gi',
    published: '2026-12-03',
    updated: '2026-12-23',
    title: 'How to Choose a BJJ Gi: Interactive Weave, GSM & IBJJF Rules Guide',
    h1: 'How to choose a BJJ gi',
    desc: 'Interactive weave & GSM fabric inspector plus everything that matters when buying a BJJ gi: pearl vs gold weave, IBJJF rules, colours, and budget.',
    faqs: [
      ['Is 350 gsm or 450 gsm better for a daily BJJ gi?', 'A 425 to 450 gsm pearl weave gi is the best everyday balance of durability and breathability. Drop to 300-350 gsm if you train in a hot gym, travel often, or need to make tournament weight.'],
      ['Which BJJ gi colours are legal in IBJJF competitions?', 'Only solid white, royal blue, and black gis are IBJJF legal, and both jacket and pants must match in colour.'],
      ['What is the difference between Pearl Weave and Gold Weave?', 'Pearl weave is lighter, dries faster, and is the modern standard; gold weave is thicker, softer, harder to grip, and heavier on the scale.']
    ],
    body: ({ link }) => `
<p class="lead">A good gi should fit, survive hundreds of training sessions and, if you compete, pass the IBJJF uniform check. Compare weaves, GSM density, and IBJJF rules in the 3D inspector below.</p>
<div data-guide-lab="bjj-weave-lab"></div>
<h2>1. Fabric weave</h2>
<ul>
<li><strong>Pearl weave</strong>: the default. Light, comfortable, durable. ${link('/gis/pearl-weave/', 'Pearl weave gis')}</li>
<li><strong>Gold weave</strong>: thicker and softer, very durable, heavier and slower to dry. ${link('/gis/gold-weave/', 'Gold weave gis')}</li>
<li><strong>Ripstop</strong>: very light and tear-resistant, used for pants and some ultralight jackets. ${link('/gis/ripstop-weave/', 'Ripstop gis')}</li>
<li><strong>Hemp blends</strong>: antibacterial, very strong, get softer over time. ${link('/gis/hemp-weave/', 'Hemp gis')}</li>
</ul>
<h2>2. Weight (gsm)</h2>
<p>Fabric weight is given in grams per square metre (gsm):</p>
<ul>
<li><strong>300–375 gsm</strong>: lightweight. Great for hot gyms, travel and making weight. ${link('/gis/lightweight/', 'Lightweight gis')}</li>
<li><strong>400–450 gsm</strong>: the all-round standard for training and competition.</li>
<li><strong>500 gsm and up</strong>: heavy, harder to grip, very durable, warm.</li>
</ul>
<h2>3. Competition rules</h2>
<p>IBJJF events accept white, blue or black gis made of cotton or a similar fabric, with no rips, and sleeves reaching within 5 cm of the wrist. Jacket and pants must be the same colour. Patches are only allowed in set places. ${link('/gis/ibjjf-approved/', 'IBJJF approved gis')}</p>
<h2>4. Colour</h2>
<p>If you only buy one gi, buy white: it is accepted everywhere. ${link('/gis/white/', 'White gis')} · ${link('/gis/blue/', 'Blue gis')} · ${link('/gis/black/', 'Black gis')}</p>
<h2>5. Budget</h2>
<ul>
<li><strong>Under $75</strong>: fine for beginners and as a spare gi. ${link('/gis/under-75/', 'Gis under $75')}</li>
<li><strong>$75–$150</strong>: where most good training and competition gis sit. ${link('/gis/under-150/', 'Gis under $150')}</li>
<li><strong>$150+</strong>: premium fabrics, limited editions and collector drops.</li>
</ul>
<p>Prices on this site are updated every day across more than 70 stores, and the same gi is often 20–40% cheaper at one store than another. ${link('/gis/on-sale/', 'See gis on sale today')}.</p>
<h2>6. Size</h2>
<p>Read the ${link('/guides/bjj-gi-size-chart/', 'BJJ gi size chart')} before ordering, and remember that cotton gis shrink.</p>`,
  },
  {
    slug: 'no-gi-gear-guide',
    published: '2026-12-03',
    updated: '2026-12-23',
    title: 'No-Gi Gear Guide: Interactive Rash Guard, Shorts & Ranked Kit Builder',
    h1: 'No-gi gear guide',
    desc: 'Interactive no-gi compression kit builder for rash guards, grappling shorts, hybrid shorts, spats, and IBJJF ranked competition gear.',
    faqs: [
      ['Should a BJJ rash guard fit tight or loose?', 'A rash guard should sit snug against your torso like compression wear so it never rides up or gives training partners loose fabric to snag.'],
      ['Do I need pocket-free shorts for no-gi grappling?', 'Yes. Pockets, zippers, and metal buttons break fingers and toes during scrambles and are banned in almost every grappling gym and tournament.'],
      ['Are long-sleeve or short-sleeve rash guards better?', 'Long sleeves shield your elbows and forearms from mat burn and skin infections; short sleeves run cooler in humid gyms.']
    ],
    body: ({ link }) => `
<p class="lead">No-gi kit is simple: a snug rash guard, pocket-free grappling shorts, and spats if you want extra knee coverage. Build your ranked kit and size below.</p>
<div data-guide-lab="bjj-nogi-kit"></div>
<h2>Rash guards</h2>
<ul>
<li><strong>Long sleeve</strong>: more protection from mat burn and fewer sweaty-arm grips. ${link('/rash-guards/long-sleeve/', 'Long sleeve rash guards')}</li>
<li><strong>Short sleeve</strong>: cooler, more freedom at the shoulders. ${link('/rash-guards/short-sleeve/', 'Short sleeve rash guards')}</li>
<li><strong>Ranked</strong>: shows your belt colour, asked for at many no-gi events. ${link('/rash-guards/ranked/', 'Ranked rash guards')}</li>
</ul>
<p>Pick a size that sits snug: a loose rash guard rides up and gives your partner something to grab.</p>
<h2>Grappling shorts</h2>
<ul>
<li><strong>Standard grappling shorts</strong>: board-shorts cut with stretch panels, no pockets, velcro or drawstring closure.</li>
<li><strong>Hybrid shorts</strong>: grappling shorts with a built-in compression liner. ${link('/shorts/hybrid/', 'Hybrid shorts')}</li>
<li><strong>Vale tudo / compression shorts</strong>: tight to the skin, nothing to catch. ${link('/shorts/compression/', 'Compression & vale tudo shorts')}</li>
</ul>
<h2>Spats</h2>
<p>Spats are compression leggings worn alone or under shorts. They protect knees from mat burn, reduce skin-to-skin contact and keep your legs warm. ${link('/spats/', 'Compare spats')}</p>
<h2>Hygiene</h2>
<p>Wash no-gi gear after every session, cold water and air dry. Synthetic fabrics hold bacteria if left damp in a bag.</p>`,
  },
];
