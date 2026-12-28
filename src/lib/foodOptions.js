// "Foods you eat & have" checklist. Each item is "English name|local name"; the English name becomes the stored value.
// Names are in English with Marathi/Hindi in brackets so users can recognise them easily.
const G = (key, title, hint, items) => ({
  key, title, hint,
  items: items.map((s) => {
    const [en, local] = s.split('|')
    return [en.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''), local ? `${en} (${local})` : en]
  }),
})

export const FOOD_GROUPS = [
  G('foods_carbs', 'Carbohydrates', 'Energy foods: grains, millets, roots and starchy foods.', [
    'Whole Wheat|गेहूं', 'Rice|चावल', 'Poha|पोहा', 'Ragi|नाचणी', 'Jowar|ज्वारी', 'Bajra|बाजरी', 'Sweet Potato|रताळे', 'Potato|बटाटा',
    'Banana|केळे', 'Dalia|दलिया', 'Chana|चना', 'Oats', 'Maize|मका', 'Rajma', 'Lentils|डाळी', 'Chickpeas|काबुली चणे', 'Papaya|पपई',
    'Apple|सफरचंद', 'Idli', 'Dosa', 'Yam|सुरण',
  ]),
  G('foods_proteins', 'Proteins', 'Foods that help build and repair muscle.', [
    'Soy Chunks|सोया वडी', 'Soybeans|सोयाबीन', 'Roasted Chana|भाजलेले चणे', 'Masoor Dal|मसूर डाळ', 'Moong Dal|मूग डाळ', 'Kala Chana|काळे चणे',
    'Peanuts|शेंगदाणे', 'Urad Dal|उडीद डाळ', 'Eggs|अंडी', 'Milk|दूध', 'Paneer|पनीर', 'Curd|दही', 'Chicken Breast|चिकन', 'Fish|मासे',
    'Chowli|चवळी', 'Matki|मटकी', 'Moth Beans', 'Green Peas|मटार', 'Rajma|राजमा', 'Kabuli Chana|काबुली चणे', 'Tur Dal|तूर डाळ',
    'Chana Dal|हरभरा डाळ', 'Pumpkin Seeds', 'Sesame Seeds', 'Almonds', 'Cashews', 'Walnuts', 'Greek Yogurt', 'Whey Protein',
  ]),
  G('foods_fats', 'Healthy fats', 'Nuts, seeds, oils and other fat sources.', [
    'Peanuts|शेंगदाणे', 'Flaxseeds|जवस', 'Sunflower Seeds|सूर्यफूल बिया', 'Pumpkin Seeds|भोपळ्याच्या बिया', 'Sesame Seeds|तीळ', 'Almonds|बदाम',
    'Walnuts|अक्रोड', 'Cashews|काजू', 'Pistachios|पिस्ता', 'Chia Seeds', 'Coconut|नारळ', 'Groundnut Oil|शेंगदाणा तेल', 'Mustard Oil|मोहरीचे तेल',
    'Ghee|तूप', 'Egg Yolk|अंड्याचा पिवळा भाग', 'Fatty Fish|बांगडा, सार्डिन', 'Soybeans|सोयाबीन', 'Peanut Butter', 'Avocado', 'Butter|लोणी',
  ]),
  G('foods_vitamins', 'Vitamin-rich foods', 'Vegetables, fruits and other foods rich in vitamins.', [
    'Carrot|गाजर', 'Sweet Potato|रताळे', 'Pumpkin|भोपळा', 'Spinach|पालक', 'Methi|मेथी', 'Drumstick Leaves|शेवग्याची पाने', 'Papaya|पपई', 'Mango|आंबा',
    'Tomato|टोमॅटो', 'Whole Wheat|गहू', 'Brown Rice|तांदूळ', 'Groundnuts|शेंगदाणे', 'Sunflower Seeds', 'Moong Dal|मूग डाळ', 'Masoor Dal|मसूर डाळ',
    'Milk|दूध', 'Curd|दही', 'Eggs|अंडी', 'Paneer|पनीर', 'Almonds|बदाम', 'Mushrooms|अळंबी', 'Chicken|चिकन', 'Fish|मासे', 'Banana|केळे', 'Potato|बटाटा',
    'Chickpeas|हरभरा', 'Amaranth Leaves|माठ', 'Peas|मटार', 'Amla|आवळा', 'Guava|पेरू', 'Lemon|लिंबू', 'Orange|संत्रे', 'Capsicum|ढोबळी मिरची',
    'Egg Yolks|अंड्याचा बलक', 'Fatty Fish|मासे', 'UV-exposed Mushrooms', 'Fortified Milk', 'Wheat Germ', 'Sunflower Oil', 'Coriander Leaves|कोथिंबीर',
    'Cabbage|कोबी', 'Broccoli', 'Soybeans|सोयाबीन',
  ]),
  G('foods_minerals', 'Mineral-rich foods', 'Foods rich in iron, calcium, potassium, iodine and other minerals.', [
    'Milk|दूध', 'Curd|दही', 'Ragi|नाचणी', 'Sesame Seeds|तीळ', 'Paneer|पनीर', 'Drumstick Leaves|शेवग्याची पाने', 'Amaranth Leaves|माठ', 'Spinach|पालक',
    'Methi|मेथी', 'Jaggery|गूळ', 'Kala Chana|काळे चणे', 'Masoor Dal|मसूर डाळ', 'Rajma|राजमा', 'Soybeans|सोयाबीन', 'Pumpkin Seeds', 'Groundnuts|शेंगदाणे',
    'Almonds|बदाम', 'Whole Wheat|गहू', 'Moong Dal|मूग डाळ', 'Chickpeas|हरभरा', 'Eggs|अंडी', 'Chicken|चिकन', 'Banana|केळे', 'Coconut Water|नारळ पाणी',
    'Potato|बटाटा', 'Sweet Potato|रताळे', 'Tomato|टोमॅटो', 'Iodized Salt|आयोडीनयुक्त मीठ', 'Buttermilk|ताक', 'Fish|मासे', 'Dal|डाळी', 'Peanuts|शेंगदाणे',
    'Sunflower Seeds', 'Oats', 'Brown Rice|तांदूळ', 'Cashews|काजू', 'Mushrooms|अळंबी',
  ]),
]

export const FOOD_KEYS = FOOD_GROUPS.map((g) => g.key)

export const WATER_OPTIONS = [
  ['lt1', 'Less than 1 litre'], ['1_2', '1 to 2 litres'], ['2_3', '2 to 3 litres'], ['gt3', 'More than 3 litres'], ['not_sure', 'Not sure'],
]
