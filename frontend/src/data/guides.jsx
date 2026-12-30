// The makhana guides at /guides. One entry per page, used by the page itself, the list, the
// product page and the sitemap. When you add one, add its address to PAGES in
// backend/services/visits.js too, or its visits are not counted.
// A section holds any of: p (paragraphs), steps (numbered), points (bullets), img, video, table,
// ourPrices (a table of our current pack prices, the price of 1 kg and the minimum order).
// Facts about our own product come from the printed pack; the rest is linked under `sources`.

import { MAKHANA_SIZE } from './company';

const NIFTEM = { label: 'NIFTEM: Detailed project report on fox nut (makhana) processing', href: 'https://niftem.ac.in/newsite/pmfme/wp-content/uploads/2022/08/makhanadpr.pdf' };
const LIFECYCLE = { label: 'makhana.org: Makhana lifecycle', href: 'https://www.makhana.org/know-makhana/makhana-lifecycle' };
const NIN = { label: 'ICMR-NIN: Dietary Guidelines for Indians, 2024', href: 'https://nin.res.in/dietaryguidelines/pdfjs/locale/DGI_2024.pdf' };

export const GUIDES = [
  {
    slug: 'how-makhana-is-made',
    lang: 'en',
    pair: 'makhana-kaise-banta-hai',
    title: 'How makhana is made',
    seoTitle: 'How Makhana Is Made: From Pond Seed to White Puff',
    description: 'How makhana is made, step by step: harvested from ponds, dried in the sun, graded, heated twice and popped by hand. With real photos from Bihar.',
    image: '/farm/popped.webp',
    imageAlt: 'A worker popping makhana by hand in a shed in Bihar',
    date: '2026-12-28',
    intro: 'Makhana is the seed of a water lily, Euryale ferox. The black seeds are collected from ponds, dried in the sun, sorted by size, heated twice in iron pans, and then struck with a wooden mallet while hot. The hard shell cracks and the inside puffs up into the white makhana you eat.',
    sections: [
      {
        title: '1. The seeds are collected from the pond',
        p: ['The plant grows in still, shallow water. When its fruit ripens, the seeds fall and settle in the mud, and people go into the water to gather them. In Bihar this happens mostly from August to October, usually in the morning. The seeds are then washed clean.'],
      },
      {
        title: '2. They dry in the sun',
        p: ['The clean seeds are small, round and black. They are spread in thin layers on an open yard and turned so that every one dries evenly. Two to three hours of bright sun is enough to make them ready to store or grade.'],
        img: { src: '/farm/drying-2.webp', alt: 'Rows of black makhana seeds drying on an open yard', caption: 'Foxnut seeds drying in an open yard in Bihar.' },
      },
      {
        title: '3. They are graded by size',
        p: ['Sieves with different hole sizes sort the seeds into about five to seven groups. This matters because seeds of the same size heat at the same speed, so they pop evenly.'],
        img: { src: '/farm/grading.webp', alt: 'Baskets and sieves used to grade makhana seeds', caption: 'Baskets and sieves in the grading shed.' },
      },
      {
        title: '4. First heating, then rest',
        p: ['The seeds are heated once and then left to rest for two to three days. This is called tempering. It loosens the kernel from the hard shell, which makes popping possible.'],
      },
      {
        title: '5. Second heating over a wood fire',
        p: ['Next the seeds go into iron pans at roughly 290 to 340°C and are stirred without a break. After about two minutes they start to crackle. That sound is the signal to take them out.'],
        img: { src: '/farm/roasting.webp', alt: 'Makhana seeds being stirred in iron pans over a wood fire', caption: 'The seeds are stirred by hand the whole time.' },
      },
      {
        title: '6. Popped by hand',
        p: ['This is the hard part. A few hot seeds are placed on a flat surface and struck once with a wooden mallet. The shell breaks and the kernel puffs up at once. It has to be done within seconds, while the seed is still hot.'],
        video: { src: '/farm/popping-hands.mp4', poster: '/farm/popping-hands-poster.webp', label: 'Makhana being popped by hand with a wooden mallet' },
      },
      {
        title: '7. Sorted and packed',
        p: ['The puffs are rubbed against each other to clean off loose skin, then sorted. Fully popped white pieces are called lava. Half-popped, hard, reddish ones are called thurri and are kept apart. About 35 to 40 kg of makhana comes from 100 kg of dry seed, which is one reason it costs more than most snacks.'],
      },
    ],
    faqs: [
      { q: 'Is makhana a lotus seed?', a: 'No. It is often sold as "lotus seed", but makhana comes from Euryale ferox, a different plant in the water lily family. Lotus seeds come from Nelumbo nucifera.' },
      { q: 'Is raw makhana already cooked?', a: 'It has been heated during popping, so it can be eaten as it is. "Raw" means it has not been roasted again or seasoned. Most people roast it lightly at home for more crunch.' },
      { q: 'Why does makhana have small red or brown spots?', a: 'They are bits of the inner seed skin that stay on the puff after the shell breaks. They are normal.' },
    ],
    sources: [NIFTEM, LIFECYCLE],
  },
  {
    slug: 'makhana-kaise-banta-hai',
    lang: 'hi',
    pair: 'how-makhana-is-made',
    title: 'मखाना कैसे बनता है',
    seoTitle: 'मखाना कैसे बनता है? तालाब से पैकेट तक पूरी प्रक्रिया',
    description: 'मखाना कैसे बनता है, आसान भाषा में: तालाब से बीज निकालना, धूप में सुखाना, छँटाई, दो बार भूनना और हाथ से फोड़ना। बिहार की असली तस्वीरों के साथ।',
    image: '/farm/drying-4.webp',
    imageAlt: 'बिहार में धूप में सूखते मखाने के बीज',
    date: '2026-12-28',
    intro: 'मखाना एक जलीय पौधे (Euryale ferox) का बीज है। इसके काले बीज तालाब से निकाले जाते हैं, धूप में सुखाए जाते हैं, आकार के हिसाब से छाँटे जाते हैं और लोहे की कड़ाही में दो बार भूने जाते हैं। फिर गरम बीज पर लकड़ी के हथौड़े से चोट की जाती है। सख्त छिलका टूटता है और अंदर का हिस्सा फूलकर सफेद मखाना बन जाता है।',
    sections: [
      {
        title: '1. तालाब से बीज निकालना',
        p: ['मखाने का पौधा ठहरे हुए, कम गहरे पानी में उगता है। फल पकने पर बीज झड़कर नीचे कीचड़ में बैठ जाते हैं। लोग पानी में उतरकर इन्हें इकट्ठा करते हैं। बिहार में यह काम ज़्यादातर अगस्त से अक्टूबर के बीच, सुबह के समय होता है। इसके बाद बीजों को धोकर साफ किया जाता है।'],
      },
      {
        title: '2. धूप में सुखाना',
        p: ['साफ बीज छोटे, गोल और काले होते हैं। इन्हें खुले आँगन में पतली परत में फैलाया जाता है और बीच-बीच में पलटा जाता है, ताकि सब बराबर सूखें। तेज़ धूप में दो से तीन घंटे काफी होते हैं।'],
        img: { src: '/farm/drying-2.webp', alt: 'खुले आँगन में सूखते मखाने के काले बीज', caption: 'बिहार के एक आँगन में सूखते मखाने के बीज।' },
      },
      {
        title: '3. आकार के हिसाब से छँटाई',
        p: ['अलग-अलग छेद वाली छलनियों से बीजों को करीब पाँच से सात आकारों में बाँटा जाता है। एक जैसे आकार के बीज एक साथ गरम होते हैं, इसलिए बराबर फूटते हैं।'],
        img: { src: '/farm/grading.webp', alt: 'मखाने के बीज छाँटने की टोकरियाँ और छलनियाँ', caption: 'छँटाई में काम आने वाली टोकरियाँ और छलनियाँ।' },
      },
      {
        title: '4. पहली भुनाई और आराम',
        p: ['बीजों को एक बार गरम करके दो से तीन दिन के लिए छोड़ दिया जाता है। इससे अंदर का दाना सख्त छिलके से ढीला हो जाता है और बाद में आसानी से फूटता है।'],
      },
      {
        title: '5. लकड़ी की आँच पर दूसरी भुनाई',
        p: ['अब बीजों को लोहे की कड़ाही में लगभग 290 से 340°C पर लगातार चलाते हुए भूना जाता है। करीब दो मिनट में चटकने की आवाज़ आने लगती है। यही बीज निकालने का सही समय होता है।'],
        img: { src: '/farm/roasting.webp', alt: 'लकड़ी की आँच पर कड़ाही में भुनते मखाने के बीज', caption: 'भूनते समय बीजों को लगातार हाथ से चलाया जाता है।' },
      },
      {
        title: '6. हाथ से फोड़ना',
        p: ['यह सबसे मुश्किल काम है। कुछ गरम बीज सपाट जगह पर रखकर लकड़ी के हथौड़े से एक चोट मारी जाती है। छिलका टूटता है और दाना तुरंत फूल जाता है। यह कुछ ही सेकंड में करना होता है, जब तक बीज गरम रहे।'],
        video: { src: '/farm/popping-hands.mp4', poster: '/farm/popping-hands-poster.webp', label: 'लकड़ी के हथौड़े से हाथ से फोड़ा जाता मखाना' },
      },
      {
        title: '7. सफाई, छँटाई और पैकिंग',
        p: ['फूले हुए मखानों को आपस में रगड़कर बचा हुआ छिलका हटाया जाता है और फिर छाँटा जाता है। पूरे फूले सफेद दानों को लावा कहते हैं। आधे फूले, सख्त और लाल दानों को ठुर्री कहते हैं और उन्हें अलग रखा जाता है। 100 किलो सूखे बीज से लगभग 35 से 40 किलो मखाना ही बनता है। मखाना महँगा होने की एक वजह यह भी है।'],
      },
    ],
    faqs: [
      { q: 'क्या मखाना कमल का बीज है?', a: 'नहीं। इसे अक्सर कमल का बीज कहा जाता है, लेकिन मखाना Euryale ferox नाम के अलग पौधे से आता है। कमल का बीज (कमल गट्टा) Nelumbo nucifera से मिलता है।' },
      { q: 'क्या कच्चा मखाना सीधे खा सकते हैं?', a: 'हाँ। मखाना बनते समय ही भुन चुका होता है। "कच्चा" का मतलब है कि इसे दोबारा भूना या मसाला नहीं लगाया गया है। ज़्यादा कुरकुरापन चाहिए तो घर पर हल्का भून लें।' },
      { q: 'मखाने पर लाल या भूरे दाग क्यों होते हैं?', a: 'ये बीज की अंदरूनी झिल्ली के टुकड़े हैं, जो छिलका टूटने के बाद लगे रह जाते हैं। यह सामान्य बात है।' },
    ],
    sources: [NIFTEM, LIFECYCLE],
  },
  {
    slug: 'how-to-roast-makhana',
    lang: 'en',
    title: 'How to roast makhana at home',
    seoTitle: 'How to Roast Makhana at Home: Pan, Air Fryer, No Oil',
    description: 'Roast makhana on low heat for 8 to 10 minutes until it snaps when pressed. Steps for a pan with ghee, dry roasting and an air fryer, plus how to keep it crisp.',
    image: '/makhana.webp',
    imageAlt: 'Makhana (fox nuts)',
    date: '2026-12-28',
    intro: 'Put the makhana in a wide pan on low heat and stir for 8 to 10 minutes. It is ready when a piece snaps between your fingers instead of bending. Add salt or spices at the end, off the heat.',
    sections: [
      {
        title: 'In a pan with ghee or oil',
        steps: [
          'Warm 1 to 2 teaspoons of ghee or oil in a wide, heavy pan on low heat. This is enough for about 50 g of makhana.',
          'Add the makhana in a loose layer. Do not fill the pan.',
          'Stir often for 8 to 10 minutes.',
          'Take one piece out, let it cool for a few seconds and press it. If it snaps, it is done. If it feels soft, roast for another minute or two.',
          'Turn off the heat, add salt and spices, and toss.',
          'Let it cool fully before you put it in a jar.',
        ],
      },
      {
        title: 'Without oil',
        p: ['Use the same pan and the same low heat, and leave out the ghee. Stir more often, because dry makhana browns faster where it touches the pan. Spices do not stick well to dry makhana, so add a few drops of oil or lemon juice at the end if you want seasoning, and stir over low heat for a minute to dry it again.'],
      },
      {
        title: 'In an air fryer',
        p: ['Set it to 160°C and cook for 6 to 8 minutes. Shake the basket every 2 minutes. Air fryers differ, so check early the first time. Makhana is very light, so do not overfill the basket.'],
      },
      {
        title: 'Easy seasonings for 50 g',
        points: [
          'Salt and pepper: a pinch of salt and ¼ teaspoon of black pepper.',
          'Masala: ¼ teaspoon each of turmeric, red chilli powder and chaat masala. Go easy on extra salt, as chaat masala is already salty.',
          'For a fast: rock salt (sendha namak) and black pepper, roasted in ghee.',
          'Sweet: melt a little jaggery in ghee and coat the roasted makhana. Spread it out to set.',
        ],
      },
      {
        title: 'Common mistakes',
        points: [
          'High heat. The outside browns while the inside stays chewy.',
          'Adding spices too early. They burn and turn bitter.',
          'Closing the jar while it is warm. The steam makes it soft again.',
        ],
      },
    ],
    faqs: [
      { q: 'How do I make soft makhana crisp again?', a: 'Dry roast it on low heat for 3 to 4 minutes, let it cool fully and move it to an airtight container.' },
      { q: 'How long does roasted makhana stay crisp?', a: 'It depends on the weather and the jar. In an airtight container it usually keeps for a week or more. In humid weather, roast smaller batches.' },
      { q: 'Do I have to roast raw makhana before eating it?', a: 'No. Our raw makhana can be eaten as it is. Roasting only adds crunch and flavour.' },
      { q: 'Can I use raw makhana for kheer?', a: 'Yes. Roast it lightly in ghee, crush some of it so the milk thickens, and simmer it in milk until soft.' },
    ],
    sources: [],
  },
  {
    slug: 'makhana-sizes-suta',
    lang: 'en',
    title: 'Makhana sizes: what 4, 5 and 6 suta mean',
    seoTitle: 'Makhana Size Guide: 4, 5 and 6 Suta in mm',
    description: 'Suta is the traditional size of makhana. 1 suta is about 3.175 mm (1/8 inch), so 4 suta is about 12.7 mm, 5 suta 15.9 mm and 6 suta 19 mm. Size chart and buying tips.',
    image: '/farm/store.webp',
    imageAlt: 'Sacks outside a makhana processing shed in Bihar',
    date: '2026-12-28',
    intro: 'Suta is the unit traders use for the width of a popped makhana. One suta is about 3.175 mm, or one-eighth of an inch. A 4 suta makhana is therefore about 12.7 mm across, a 5 suta about 15.9 mm and a 6 suta about 19 mm.',
    sections: [
      {
        title: 'Makhana size chart',
        table: {
          head: ['Size', 'About how wide', 'Often used for'],
          rows: [
            ['3 suta', '9.5 to 12.6 mm', 'Kheer, curries, grinding into flour'],
            ['4 suta', '12.7 to 15.8 mm', 'Everyday snacking and cooking'],
            ['5 suta', '15.9 to 19.0 mm', 'Snacking and flavoured makhana'],
            ['6 suta', '19.1 to 22.2 mm', 'Gifting and premium packs'],
          ],
        },
        p: ['There is no single rule that every seller follows. A bag marked "5 suta" from one seller can look like "4 suta" from another. If size matters to you, ask for it in millimetres.'],
      },
      {
        title: 'Does bigger mean better?',
        p: [
          'Bigger makhana costs more mainly because fewer seeds pop to that size. It looks good in a bowl and feels airy to bite.',
          'For cooking, size matters much less. In kheer or a curry, smaller pieces soak up flavour well and cost less.',
        ],
      },
      {
        title: 'What to check besides size',
        points: [
          'Dry and light. Good makhana weighs almost nothing and snaps when pressed after roasting.',
          'Few hard, half-popped pieces (thurri) at the bottom of the bag.',
          'Even colour. Off-white with small reddish-brown specks is normal.',
          'No stale or musty smell.',
          'A packing date and a sealed pack.',
        ],
      },
      {
        title: 'Measure it at home',
        p: ['Put ten pieces in a straight line along a ruler, read the total length in millimetres and divide by ten. Then divide by 3.175 to get the size in suta.'],
      },
    ],
    faqs: [
      { q: 'What is 5 suta in mm?', a: 'About 15.9 mm. Traders usually sell pieces from about 15.9 to 19 mm as 5 suta.' },
      { q: 'What does 6+ suta mean?', a: 'It usually means pieces of about 19 mm or more. Sellers use it differently, so ask for the smallest size in millimetres.' },
      { q: 'What size is FreshFromFarms makhana?', a: `${MAKHANA_SIZE}. Pieces vary a little within a pack.` },
    ],
    sources: [
      { label: 'Makhana Udyog: Suta size chart', href: 'https://makhanaudyog.com/blog/makhana-grading-standards-understanding-suta-sizes-quality-and-wholesale-pricing-36' },
      { label: 'TirhutWala: Makhana suta size guide', href: 'https://www.tirhutwala.com/understand-makhana-grades' },
    ],
  },
  {
    slug: 'makhana-protein-per-100g',
    lang: 'en',
    title: 'How much protein is in makhana?',
    seoTitle: 'Makhana Protein per 100g and per Bowl',
    description: 'Makhana has about 9.7 g of protein per 100 g, or 2.4 g in a 25 g serving. Calories, carbs and fat per serving, and how that compares with your daily need.',
    image: '/packs/raw-back.webp',
    imageAlt: 'Nutrition facts printed on the back of the FreshFromFarms raw makhana pack',
    contain: true,
    date: '2026-12-28',
    intro: 'Our raw makhana has about 9.7 g of protein per 100 g. A normal 25 g serving gives about 2.4 g of protein and 88 kcal. It is a light, low-fat snack, but not a high-protein food.',
    sections: [
      {
        title: 'Nutrition per 100 g and per serving',
        table: {
          head: ['', 'Per 100 g', '25 g serving'],
          rows: [
            ['Energy', '350 kcal', '88 kcal'],
            ['Protein', '9.7 g', '2.4 g'],
            ['Carbohydrate', '77 g', '19.3 g'],
            ['Added sugars', '0 g', '0 g'],
            ['Total fat', '0.1 g', '0.03 g'],
            ['Sodium', '5 mg', '1.3 mg'],
          ],
        },
        p: ['These are the approximate values printed on our pack, for plain makhana. Ghee, oil or seasoning adds to them: one teaspoon of ghee adds about 40 kcal.'],
      },
      {
        title: 'How much of your daily protein is that?',
        p: [
          'The Indian guideline for healthy adults is 0.83 g of protein per kg of body weight each day. For a person of 60 kg, that is about 50 g.',
          'A 25 g serving of makhana gives about 5% of that. It helps a little, but dal, curd, paneer, eggs, chana or meat should do most of the work.',
        ],
      },
      {
        title: 'Why 100 g is misleading for makhana',
        p: ['Makhana is mostly air. 100 g fills a very large bowl, far more than most people eat at once. When you compare snacks, look at the amount you really eat.'],
      },
      {
        title: 'Simple ways to add protein',
        points: [
          'Mix roasted makhana with roasted chana or peanuts.',
          'Stir it into a bowl of thick curd with salt and cumin.',
          'Cook it in milk as kheer.',
          'Add it to a paneer or matar curry.',
        ],
      },
    ],
    faqs: [
      { q: 'How many calories are in 100 g of makhana?', a: 'About 350 kcal for plain makhana, by the values printed on our pack. A 25 g serving has about 88 kcal.' },
      { q: 'Is makhana good for building muscle?', a: 'Not on its own. A serving has only about 2.4 g of protein. Use it as a light snack next to foods with more protein.' },
      { q: 'Does roasting change the protein?', a: 'Not in a way that matters for a snack. What changes most is the fat and calories, if you add ghee or oil.' },
    ],
    sources: [NIN],
  },
  {
    slug: 'makhana-price-per-kg',
    lang: 'en',
    title: 'Makhana price per kg: what to expect',
    seoTitle: 'Makhana Price per kg in India (2026)',
    description: 'What 1 kg of makhana costs in India: wholesale rates in Bihar and Delhi in October 2026, our own pack prices per kg, and how to compare packs fairly.',
    image: '/farm/drying-5.webp',
    imageAlt: 'Makhana seeds drying in an open yard in Bihar',
    date: '2026-12-29',
    intro: 'At the start of October 2026, makhana sold for about ₹530 to ₹565 per kg in the wholesale markets of Bihar where it is produced, and for about ₹700 to ₹1,250 per kg wholesale in Delhi. Small sealed packs cost more per kg, because sorting, packing and delivery are added.',
    sections: [
      {
        title: 'Wholesale prices, October 2026',
        table: {
          head: ['Market', 'Price per kg'],
          rows: [
            ['Bihar producing markets, such as Purnia and Gulabbagh', '₹530 to ₹565'],
            ['Delhi wholesale, all grades', '₹700 to ₹1,250'],
          ],
        },
        p: [
          'These are trade prices for large sacks, reported on 1 October 2026. The new crop had opened at about ₹1,050 per kg in Bihar and then fell by almost half in six weeks, because more ponds were planted and the harvest was large.',
          'Prices move quickly, so ask for the rate on the day you buy.',
        ],
      },
      {
        title: 'Our price per kg today',
        ourPrices: true,
        p: ['These are our current prices for raw makhana. When you compare sellers, look at the total you pay with delivery, not only the pack price.'],
      },
      {
        title: 'How to compare two packs',
        p: ['Divide the price by the weight in grams, then multiply by 1,000. For example, a 100 g pack at ₹150 costs ₹1,500 per kg, and a 250 g pack at ₹350 costs ₹1,400 per kg. The second pack is cheaper, even though you pay more for it.'],
      },
      {
        title: 'Why one makhana costs more than another',
        points: [
          'Size. Bigger pieces cost more, because fewer seeds pop to that size.',
          'Sorting. Packs with few broken or hard pieces take more hand work.',
          'Dryness. Damp makhana weighs more, so you pay for water.',
          'Season. Prices are often lower just after the harvest, when supply is high.',
          'Pack size. Small packs often cost more per kg than large ones, but not always. Compare the price per kg.',
          'Flavour. Roasting and seasoning add to the price.',
        ],
      },
      {
        title: 'When a low price is a warning',
        points: [
          'The size is not stated, or the seller will not tell you in millimetres.',
          'There is no packing date or FSSAI number on the pack.',
          'The pieces feel soft or smell stale.',
        ],
      },
    ],
    faqs: [
      { q: 'How much does 1 kg of makhana cost?', a: 'In October 2026, about ₹530 to ₹565 wholesale in Bihar and ₹700 to ₹1,250 wholesale in Delhi, depending on grade. Small retail packs usually cost more per kg.' },
      { q: 'Why is makhana so expensive?', a: 'The seeds are collected from ponds, then sorted, heated and popped mostly by hand. It is also very light, so 1 kg is a very large bag.' },
      { q: 'Can I buy makhana in bulk from you?', a: 'Yes. Send us the quantity and your city from our Bulk and gifting page, and we will reply with a price.' },
    ],
    sources: [{ label: 'CMB News: Makhana price report, 1 October 2026', href: 'https://commodity-board.com/makhana-crash-reshapes-nut-market-sentiment-as-growers-resist-further-selling' }],
  },
  {
    slug: 'makhana-for-vrat',
    lang: 'en',
    title: 'Can you eat makhana in a vrat?',
    seoTitle: 'Makhana for Vrat: Can You Eat It While Fasting?',
    description: 'Yes, makhana is widely eaten in Navratri and Ekadashi fasts, because it is a seed and not a grain. What to check on the pack, and four easy vrat recipes.',
    image: '/makhana.webp',
    imageAlt: 'Roasted makhana on a dark stone plate',
    date: '2026-12-29',
    intro: 'Yes. Makhana is widely eaten during Navratri, Ekadashi and other Hindu fasts. It is the seed of a water lily, not a grain such as wheat or rice. Use plain makhana, ghee and rock salt (sendha namak) in place of ordinary salt.',
    sections: [
      {
        title: 'Why makhana is used for fasting',
        points: [
          'It is a seed, not a cereal or a dal, and those are what many fasts leave out.',
          'It is quick to make: 8 to 10 minutes in a pan with a little ghee.',
          'It works both salty and sweet.',
        ],
        p: ['Fasting rules differ between families, regions and temples. Some fasts allow only fruit or water. If you are not sure, follow what your family does.'],
      },
      {
        title: 'What to check on the pack',
        points: [
          'The ingredients list should say only makhana (fox nuts).',
          'Ready-flavoured makhana may contain ordinary salt, onion, garlic or other ingredients that your fast does not allow.',
          'Our raw makhana has one ingredient and no salt, so you can season it yourself.',
        ],
      },
      {
        title: '1. Roasted makhana with sendha namak',
        steps: [
          'Warm 2 teaspoons of ghee in a wide, heavy pan on low heat.',
          'Add 50 g of makhana and stir for 8 to 10 minutes, until a piece snaps when pressed.',
          'Turn off the heat. Add a pinch of sendha namak and some black pepper, and toss.',
        ],
      },
      {
        title: '2. Makhana chaat',
        p: ['Mix roasted makhana with boiled potato, curd, roasted cumin powder, sendha namak and a little green chilli. Eat it straight away, because the makhana turns soft in curd.'],
      },
      {
        title: '3. Sweet makhana with jaggery',
        p: ['Melt 50 g of jaggery with 1 teaspoon of ghee and 1 tablespoon of water on low heat. When it is thick and sticky, add 50 g of roasted makhana and coat it quickly. Spread the pieces on a greased plate to cool.'],
      },
      {
        title: '4. Makhana kheer',
        p: ['Milk, makhana, sugar and cardamom are all you need. The full recipe is in our kheer guide, linked below.'],
      },
      {
        title: 'Will it keep you full?',
        p: ['Only for a while. A 25 g serving of plain makhana has about 88 kcal and 2.4 g of protein. On a long fast, have it with milk, curd, fruit or nuts if your fast allows them, and drink enough water. If you are pregnant, have diabetes or take medicine, ask your doctor before you fast.'],
      },
    ],
    faqs: [
      { q: 'Can we eat makhana in Ekadashi?', a: 'Many people do, because makhana is not a grain. Customs differ, so follow your own family or temple.' },
      { q: 'Can we eat makhana in Navratri?', a: 'Yes, it is a common Navratri snack, usually roasted in ghee with sendha namak or cooked as kheer.' },
      { q: 'Which salt should I use?', a: 'Sendha namak (rock salt) is the usual choice in a vrat, in place of ordinary table salt.' },
      { q: 'Is flavoured makhana allowed in a vrat?', a: 'Check the ingredients. Many flavoured packs contain ordinary salt, onion or garlic. Plain makhana is the safe choice.' },
    ],
    sources: [{ label: 'Dassana’s Veg Recipes: Foods and recipes for Ekadashi fasting', href: 'https://www.vegrecipesofindia.com/ekadashi-recipes/' }],
  },
  {
    slug: 'makhana-kheer-recipe',
    lang: 'en',
    title: 'Makhana kheer recipe',
    seoTitle: 'Makhana Kheer Recipe: 1 Litre Milk, 4 Bowls',
    description: 'A simple makhana kheer recipe with exact amounts: 1 litre milk, 2 cups makhana and ¼ cup sugar for 4 bowls. Steps, tips and a version for fasting.',
    image: '/packs/raw.webp',
    imageAlt: 'FreshFromFarms raw makhana pack',
    contain: true,
    date: '2026-12-29',
    intro: 'For 4 bowls of makhana kheer you need 1 litre of milk, 2 cups of makhana and ¼ cup of sugar. Simmer the milk until it thickens, add roasted and crushed makhana, and cook for 5 to 7 minutes more. It takes about 45 minutes, most of it slow simmering.',
    sections: [
      {
        title: 'Ingredients for 4 bowls',
        points: [
          '1 litre full-cream milk',
          '2 cups raw makhana',
          '¼ cup sugar, or to taste',
          '1 tablespoon ghee',
          '3 or 4 green cardamom pods, crushed',
          '2 tablespoons chopped cashews and almonds, and a few raisins',
          'A few strands of saffron (optional)',
        ],
      },
      {
        title: 'Steps',
        steps: [
          'Bring the milk to a boil in a heavy pan. Turn the heat to low and simmer for 25 to 30 minutes, stirring often, until it is clearly thicker.',
          'While it simmers, warm the ghee in another pan. Fry the nuts for a minute until golden, and take them out.',
          'In the same pan, roast the makhana on low heat for 6 to 8 minutes, until a piece snaps when pressed.',
          'Let it cool a little. Crush most of it roughly with your hands or a mortar, and keep a handful whole.',
          'Add the sugar, cardamom and saffron to the milk, and stir until the sugar melts.',
          'Add all the makhana and simmer for 5 to 7 minutes, until it is soft and the kheer is thick.',
          'Add the nuts and raisins. Serve warm or cold.',
        ],
      },
      {
        title: 'Tips',
        points: [
          'Kheer gets thicker as it cools. Stop cooking while it is still a little thinner than you want, or add warm milk later.',
          'Do not grind all the makhana into powder. It can make the kheer pasty.',
          'Scrape the bottom and sides of the pan as you stir, so the milk does not burn.',
          'To use jaggery in place of sugar, take the pan off the heat and let it cool for a few minutes first. Jaggery can split boiling milk.',
          'Small makhana works as well as large here, because it goes soft in the milk.',
        ],
      },
      {
        title: 'For a vrat',
        p: ['This recipe has no grain. Milk, makhana, sugar, ghee and nuts are used in many fasts, but check what your own fast allows.'],
      },
    ],
    faqs: [
      { q: 'Do I have to roast makhana before making kheer?', a: 'It is better to. Roasting makes it easy to crush and gives the kheer a nutty taste. Without roasting it can turn chewy.' },
      { q: 'How long does makhana kheer keep?', a: 'Keep it covered in the fridge and eat it within 2 days. Add a little milk when you warm it.' },
      { q: 'Why is my kheer too thick?', a: 'Makhana keeps soaking up milk as it stands. Stir in some warm milk until it is as thin as you like.' },
    ],
    sources: [{ label: 'Goya: A classic makhana kheer recipe from Mithila', href: 'https://www.goya.in/blog/a-classic-makhana-kheer-from-mithila' }],
  },
];

export const guideBySlug = (slug) => GUIDES.find((g) => g.slug === slug);
