/* System for All - Food prices, the logic (27 Dec 2026, Giulio). Works in any browser (phone or computer)
   and in Node for the tests. Prices: Open Prices (prices.openfoodfacts.org), the open food-price database
   anyone can add to. Places: OpenStreetMap (Nominatim). Only a country code or a point on the map is sent. */
(function (root) {
  "use strict";
  const API = "https://prices.openfoodfacts.org/api/v1";
  const GEO = "https://nominatim.openstreetmap.org";
  const ADD_URL = "https://prices.openfoodfacts.org/proofs/add/price-tags";   // photos of price tags, read by their computer
  const RECEIPT_URL = "https://prices.openfoodfacts.org/proofs/add/receipt";
  const NEAREST_RINGS = [25, 50, 100, 200];   // only for the one "nearest price" line, never for the list
  const RECENT_DAYS = 180;
  const BUTTONS = 19;     // the first 19 items get a quick button; the rest are found by typing
  const LOCAL_KM = 10;   // 27 Dec (Giulio): 5 km first, then "raise the limit to 10 km" (Lerum + Landvetter, never Landskrona)
  const RINGS = [LOCAL_KM];   // no widening: Landvetter, Lerum - never Landskrona
  const TOP = 3;

  // Common items: Open Food Facts category, unit to compare in, words people type (13 languages).
  // The first word of a language is its button label.
  const ITEMS = [
    ["en:milks", "l", {en: ["Milk"], sv: ["Mjölk"], it: ["Latte"], de: ["Milch"], fr: ["Lait"], es: ["Leche"], pt: ["Leite"], fi: ["Maito"], nb: ["Melk"], da: ["Mælk"], pl: ["Mleko"], zh: ["牛奶", "奶"], ar: ["حليب", "لبن"]}],
    ["en:breads", "kg", {en: ["Bread"], sv: ["Bröd"], it: ["Pane"], de: ["Brot"], fr: ["Pain"], es: ["Pan"], pt: ["Pão"], fi: ["Leipä"], nb: ["Brød"], da: ["Brød"], pl: ["Chleb"], zh: ["面包"], ar: ["خبز"]}],
    ["en:eggs", "piece", {en: ["Eggs", "egg"], sv: ["Ägg"], it: ["Uova", "uovo"], de: ["Eier", "ei"], fr: ["Œufs", "oeufs", "oeuf"], es: ["Huevos", "huevo"], pt: ["Ovos", "ovo"], fi: ["Munat", "kananmunat"], nb: ["Egg"], da: ["Æg"], pl: ["Jajka", "jaja"], zh: ["鸡蛋", "蛋"], ar: ["بيض"]}],
    ["en:butters", "kg", {en: ["Butter"], sv: ["Smör"], it: ["Burro"], de: ["Butter"], fr: ["Beurre"], es: ["Mantequilla"], pt: ["Manteiga"], fi: ["Voi"], nb: ["Smør"], da: ["Smør"], pl: ["Masło"], zh: ["黄油"], ar: ["زبدة"]}],
    ["en:cheeses", "kg", {en: ["Cheese"], sv: ["Ost"], it: ["Formaggio"], de: ["Käse"], fr: ["Fromage"], es: ["Queso"], pt: ["Queijo"], fi: ["Juusto"], nb: ["Ost"], da: ["Ost"], pl: ["Ser"], zh: ["奶酪"], ar: ["جبن", "جبنة"]}],
    ["en:yogurts", "kg", {en: ["Yogurt", "yoghurt"], sv: ["Yoghurt", "fil"], it: ["Yogurt"], de: ["Joghurt"], fr: ["Yaourt"], es: ["Yogur"], pt: ["Iogurte"], fi: ["Jogurtti"], nb: ["Yoghurt"], da: ["Yoghurt"], pl: ["Jogurt"], zh: ["酸奶"], ar: ["زبادي", "روب"]}],
    ["en:pastas", "kg", {en: ["Pasta"], sv: ["Pasta"], it: ["Pasta"], de: ["Nudeln", "pasta"], fr: ["Pâtes", "pates"], es: ["Pasta"], pt: ["Massa"], fi: ["Pasta"], nb: ["Pasta"], da: ["Pasta"], pl: ["Makaron"], zh: ["意大利面", "面条"], ar: ["معكرونة", "مكرونة"]}],
    ["en:rices", "kg", {en: ["Rice"], sv: ["Ris"], it: ["Riso"], de: ["Reis"], fr: ["Riz"], es: ["Arroz"], pt: ["Arroz"], fi: ["Riisi"], nb: ["Ris"], da: ["Ris"], pl: ["Ryż"], zh: ["大米", "米"], ar: ["أرز", "رز"]}],
    ["en:coffees", "kg", {en: ["Coffee"], sv: ["Kaffe"], it: ["Caffè", "caffe"], de: ["Kaffee"], fr: ["Café", "cafe"], es: ["Café", "cafe"], pt: ["Café", "cafe"], fi: ["Kahvi"], nb: ["Kaffe"], da: ["Kaffe"], pl: ["Kawa"], zh: ["咖啡"], ar: ["قهوة"]}],
    ["en:sugars", "kg", {en: ["Sugar"], sv: ["Socker"], it: ["Zucchero"], de: ["Zucker"], fr: ["Sucre"], es: ["Azúcar", "azucar"], pt: ["Açúcar", "acucar"], fi: ["Sokeri"], nb: ["Sukker"], da: ["Sukker"], pl: ["Cukier"], zh: ["糖", "白糖"], ar: ["سكر"]}],
    ["en:flours", "kg", {en: ["Flour"], sv: ["Vetemjöl", "mjöl"], it: ["Farina"], de: ["Mehl"], fr: ["Farine"], es: ["Harina"], pt: ["Farinha"], fi: ["Vehnäjauho", "jauho"], nb: ["Hvetemel", "mel"], da: ["Hvedemel", "mel"], pl: ["Mąka", "maka"], zh: ["面粉"], ar: ["دقيق", "طحين"]}],
    ["en:olive-oils", "l", {en: ["Olive oil"], sv: ["Olivolja"], it: ["Olio d'oliva", "olio"], de: ["Olivenöl"], fr: ["Huile d'olive"], es: ["Aceite de oliva", "aceite"], pt: ["Azeite"], fi: ["Oliiviöljy"], nb: ["Olivenolje"], da: ["Olivenolie"], pl: ["Oliwa"], zh: ["橄榄油"], ar: ["زيت زيتون"]}],
    ["en:bananas", "kg", {en: ["Bananas", "banana"], sv: ["Bananer", "banan"], it: ["Banane", "banana"], de: ["Bananen", "banane"], fr: ["Bananes", "banane"], es: ["Plátanos", "platano", "banana"], pt: ["Bananas", "banana"], fi: ["Banaanit", "banaani"], nb: ["Bananer", "banan"], da: ["Bananer", "banan"], pl: ["Banany", "banan"], zh: ["香蕉"], ar: ["موز"]}],
    ["en:apples", "kg", {en: ["Apples", "apple"], sv: ["Äpplen", "äpple"], it: ["Mele", "mela"], de: ["Äpfel", "apfel"], fr: ["Pommes", "pomme"], es: ["Manzanas", "manzana"], pt: ["Maçãs", "maca"], fi: ["Omenat", "omena"], nb: ["Epler", "eple"], da: ["Æbler", "æble"], pl: ["Jabłka", "jablko"], zh: ["苹果"], ar: ["تفاح"]}],
    ["en:potatoes", "kg", {en: ["Potatoes", "potato"], sv: ["Potatis"], it: ["Patate", "patata"], de: ["Kartoffeln", "kartoffel"], fr: ["Pommes de terre"], es: ["Patatas", "papas"], pt: ["Batatas", "batata"], fi: ["Perunat", "peruna"], nb: ["Poteter", "potet"], da: ["Kartofler"], pl: ["Ziemniaki"], zh: ["土豆", "马铃薯"], ar: ["بطاطس", "بطاطا"]}],
    ["en:tomatoes", "kg", {en: ["Tomatoes", "tomato"], sv: ["Tomater", "tomat"], it: ["Pomodori", "pomodoro"], de: ["Tomaten", "tomate"], fr: ["Tomates", "tomate"], es: ["Tomates", "tomate"], pt: ["Tomates", "tomate"], fi: ["Tomaatit", "tomaatti"], nb: ["Tomater", "tomat"], da: ["Tomater", "tomat"], pl: ["Pomidory", "pomidor"], zh: ["西红柿", "番茄"], ar: ["طماطم", "بندورة"]}],
    ["en:onions", "kg", {en: ["Onions", "onion"], sv: ["Lök", "gul lök"], it: ["Cipolle", "cipolla"], de: ["Zwiebeln", "zwiebel"], fr: ["Oignons", "oignon"], es: ["Cebollas", "cebolla"], pt: ["Cebolas", "cebola"], fi: ["Sipulit", "sipuli"], nb: ["Løk"], da: ["Løg"], pl: ["Cebula"], zh: ["洋葱"], ar: ["بصل"]}],
    ["en:carrots", "kg", {en: ["Carrots", "carrot"], sv: ["Morötter", "morot"], it: ["Carote", "carota"], de: ["Karotten", "möhren"], fr: ["Carottes", "carotte"], es: ["Zanahorias", "zanahoria"], pt: ["Cenouras", "cenoura"], fi: ["Porkkanat", "porkkana"], nb: ["Gulrøtter", "gulrot"], da: ["Gulerødder"], pl: ["Marchew"], zh: ["胡萝卜"], ar: ["جزر"]}],
    // 27 Dec (Giulio: "add also frozen items"): a quick button for all frozen food
    ["en:frozen-foods", "kg", {en: ["Frozen food", "frozen"], sv: ["Fryst", "frysta", "djupfryst", "frysvaror"], it: ["Surgelati", "surgelato", "surgelata"], de: ["Tiefkühlkost", "tiefgekühlt", "TK"], fr: ["Surgelés", "surgelé", "surgelée"], es: ["Congelados", "congelado", "congelada"], pt: ["Congelados", "congelado", "congelada"], fi: ["Pakasteet", "pakaste"], nb: ["Frysevarer", "frossen", "frosne"], da: ["Frostvarer", "frost", "frosne"], pl: ["Mrożonki", "mrożone", "mrożona"], zh: ["冷冻食品", "冷冻", "速冻"], ar: ["أطعمة مجمدة", "مجمد", "مجمدة"]}],
    // 27 Dec (Giulio: "even if I'm in Sweden and write in Italian it should understand"): more everyday items.
    ["en:hams", "kg", {en: ["Ham"], sv: ["Skinka"], it: ["Prosciutto"], de: ["Schinken"], fr: ["Jambon"], es: ["Jamón", "jamon"], pt: ["Fiambre", "presunto"], fi: ["Kinkku"], nb: ["Skinke"], da: ["Skinke"], pl: ["Szynka"], zh: ["火腿"], ar: ["لحم مقدد", "هام"]}],
    ["en:sausages", "kg", {en: ["Sausages", "sausage"], sv: ["Korv"], it: ["Salsicce", "salsiccia", "würstel"], de: ["Würstchen", "wurst"], fr: ["Saucisses", "saucisse"], es: ["Salchichas", "salchicha"], pt: ["Salsichas", "salsicha"], fi: ["Makkara"], nb: ["Pølser", "pølse"], da: ["Pølser", "pølse"], pl: ["Kiełbasa", "parówki"], zh: ["香肠"], ar: ["نقانق", "سجق"]}],
    ["en:creams", "l", {en: ["Cream"], sv: ["Grädde"], it: ["Panna"], de: ["Sahne"], fr: ["Crème", "creme"], es: ["Nata", "crema"], pt: ["Natas"], fi: ["Kerma"], nb: ["Fløte"], da: ["Fløde"], pl: ["Śmietana", "smietana"], zh: ["奶油"], ar: ["قشطة", "كريمة"]}],
    ["en:oat-flakes", "kg", {en: ["Oats", "oat flakes", "porridge oats"], sv: ["Havregryn"], it: ["Fiocchi d'avena", "avena"], de: ["Haferflocken"], fr: ["Flocons d'avoine", "avoine"], es: ["Copos de avena", "avena"], pt: ["Flocos de aveia", "aveia"], fi: ["Kaurahiutaleet"], nb: ["Havregryn"], da: ["Havregryn"], pl: ["Płatki owsiane"], zh: ["燕麦片", "燕麦"], ar: ["شوفان"]}],
    ["en:breakfast-cereals", "kg", {en: ["Cereal", "cornflakes"], sv: ["Flingor", "cornflakes"], it: ["Cereali", "cornflakes"], de: ["Cornflakes", "müsli"], fr: ["Céréales", "cereales"], es: ["Cereales"], pt: ["Cereais"], fi: ["Murot"], nb: ["Frokostblanding"], da: ["Morgenmadsprodukter", "cornflakes"], pl: ["Płatki śniadaniowe"], zh: ["麦片", "早餐谷物"], ar: ["رقائق الذرة", "حبوب الإفطار"]}],
    ["en:teas", "kg", {en: ["Tea"], sv: ["Te"], it: ["Tè", "te"], de: ["Tee"], fr: ["Thé", "the"], es: ["Té", "te"], pt: ["Chá", "cha"], fi: ["Tee"], nb: ["Te"], da: ["Te"], pl: ["Herbata"], zh: ["茶", "茶叶"], ar: ["شاي"]}],
    ["en:orange-juices", "l", {en: ["Orange juice", "juice"], sv: ["Apelsinjuice", "juice"], it: ["Succo d'arancia", "succo"], de: ["Orangensaft", "saft"], fr: ["Jus d'orange", "jus"], es: ["Zumo de naranja", "jugo de naranja", "zumo"], pt: ["Sumo de laranja", "suco de laranja"], fi: ["Appelsiinimehu", "mehu"], nb: ["Appelsinjuice", "juice"], da: ["Appelsinjuice", "juice"], pl: ["Sok pomarańczowy", "sok"], zh: ["橙汁", "果汁"], ar: ["عصير برتقال", "عصير"]}],
    ["en:waters", "l", {en: ["Water"], sv: ["Vatten"], it: ["Acqua"], de: ["Wasser"], fr: ["Eau"], es: ["Agua"], pt: ["Água", "agua"], fi: ["Vesi"], nb: ["Vann"], da: ["Vand"], pl: ["Woda"], zh: ["水", "矿泉水"], ar: ["ماء", "مياه"]}],
    ["en:sunflower-oils", "l", {en: ["Sunflower oil", "cooking oil"], sv: ["Solrosolja", "matolja"], it: ["Olio di semi di girasole", "olio di semi"], de: ["Sonnenblumenöl"], fr: ["Huile de tournesol"], es: ["Aceite de girasol"], pt: ["Óleo de girassol"], fi: ["Auringonkukkaöljy"], nb: ["Solsikkeolje"], da: ["Solsikkeolie"], pl: ["Olej słonecznikowy", "olej"], zh: ["葵花籽油", "食用油"], ar: ["زيت دوار الشمس", "زيت"]}],
    ["en:salts", "kg", {en: ["Salt"], sv: ["Salt"], it: ["Sale"], de: ["Salz"], fr: ["Sel"], es: ["Sal"], pt: ["Sal"], fi: ["Suola"], nb: ["Salt"], da: ["Salt"], pl: ["Sól", "sol"], zh: ["盐"], ar: ["ملح"]}],
    ["en:honeys", "kg", {en: ["Honey"], sv: ["Honung"], it: ["Miele"], de: ["Honig"], fr: ["Miel"], es: ["Miel"], pt: ["Mel"], fi: ["Hunaja"], nb: ["Honning"], da: ["Honning"], pl: ["Miód", "miod"], zh: ["蜂蜜"], ar: ["عسل"]}],
    ["en:jams", "kg", {en: ["Jam"], sv: ["Sylt"], it: ["Marmellata", "confettura"], de: ["Marmelade", "konfitüre"], fr: ["Confiture"], es: ["Mermelada"], pt: ["Compota", "doce"], fi: ["Hillo"], nb: ["Syltetøy"], da: ["Syltetøj"], pl: ["Dżem", "dzem"], zh: ["果酱"], ar: ["مربى"]}],
    ["en:chocolates", "kg", {en: ["Chocolate"], sv: ["Choklad"], it: ["Cioccolato", "cioccolata"], de: ["Schokolade"], fr: ["Chocolat"], es: ["Chocolate"], pt: ["Chocolate"], fi: ["Suklaa"], nb: ["Sjokolade"], da: ["Chokolade"], pl: ["Czekolada"], zh: ["巧克力"], ar: ["شوكولاتة", "شوكولاته"]}],
    ["en:biscuits", "kg", {en: ["Biscuits", "cookies"], sv: ["Kex", "kakor"], it: ["Biscotti"], de: ["Kekse"], fr: ["Biscuits"], es: ["Galletas"], pt: ["Bolachas", "biscoitos"], fi: ["Keksit", "keksi"], nb: ["Kjeks"], da: ["Kiks", "småkager"], pl: ["Ciastka", "herbatniki"], zh: ["饼干"], ar: ["بسكويت"]}],
    ["en:canned-tunas", "kg", {en: ["Tuna"], sv: ["Tonfisk"], it: ["Tonno"], de: ["Thunfisch"], fr: ["Thon"], es: ["Atún", "atun"], pt: ["Atum"], fi: ["Tonnikala"], nb: ["Tunfisk"], da: ["Tun"], pl: ["Tuńczyk", "tunczyk"], zh: ["金枪鱼"], ar: ["تونة"]}],
    ["en:salmons", "kg", {en: ["Salmon"], sv: ["Lax"], it: ["Salmone"], de: ["Lachs"], fr: ["Saumon"], es: ["Salmón", "salmon"], pt: ["Salmão", "salmao"], fi: ["Lohi"], nb: ["Laks"], da: ["Laks"], pl: ["Łosoś", "losos"], zh: ["三文鱼", "鲑鱼"], ar: ["سلمون"]}],
    ["en:chickens", "kg", {en: ["Chicken"], sv: ["Kyckling"], it: ["Pollo"], de: ["Hähnchen", "huhn"], fr: ["Poulet"], es: ["Pollo"], pt: ["Frango"], fi: ["Kana", "broileri"], nb: ["Kylling"], da: ["Kylling"], pl: ["Kurczak"], zh: ["鸡肉", "鸡"], ar: ["دجاج"]}],
    ["en:lentils", "kg", {en: ["Lentils"], sv: ["Linser"], it: ["Lenticchie"], de: ["Linsen"], fr: ["Lentilles"], es: ["Lentejas"], pt: ["Lentilhas"], fi: ["Linssit"], nb: ["Linser"], da: ["Linser"], pl: ["Soczewica"], zh: ["扁豆", "小扁豆"], ar: ["عدس"]}],
    ["en:chickpeas", "kg", {en: ["Chickpeas"], sv: ["Kikärtor"], it: ["Ceci"], de: ["Kichererbsen"], fr: ["Pois chiches"], es: ["Garbanzos"], pt: ["Grão-de-bico", "grao de bico"], fi: ["Kikherneet"], nb: ["Kikerter"], da: ["Kikærter"], pl: ["Ciecierzyca"], zh: ["鹰嘴豆"], ar: ["حمص"]}],
    ["en:tomato-sauces", "kg", {en: ["Tomato sauce", "passata"], sv: ["Krossade tomater", "tomatsås", "passata"], it: ["Passata", "salsa di pomodoro", "pelati"], de: ["Tomatensoße", "passierte tomaten"], fr: ["Sauce tomate", "coulis de tomate"], es: ["Tomate triturado", "salsa de tomate"], pt: ["Polpa de tomate", "molho de tomate"], fi: ["Tomaattimurska", "tomaattikastike"], nb: ["Hakkede tomater", "tomatsaus"], da: ["Hakkede tomater", "tomatsauce"], pl: ["Passata", "sos pomidorowy"], zh: ["番茄酱", "番茄酱汁"], ar: ["صلصة طماطم", "معجون طماطم"]}],
    ["en:cucumbers", "kg", {en: ["Cucumber"], sv: ["Gurka"], it: ["Cetrioli", "cetriolo"], de: ["Gurke", "gurken"], fr: ["Concombre"], es: ["Pepino"], pt: ["Pepino"], fi: ["Kurkku"], nb: ["Agurk"], da: ["Agurk"], pl: ["Ogórek", "ogorek"], zh: ["黄瓜"], ar: ["خيار"]}],
    ["en:lemons", "kg", {en: ["Lemons", "lemon"], sv: ["Citroner", "citron"], it: ["Limoni", "limone"], de: ["Zitronen", "zitrone"], fr: ["Citrons", "citron"], es: ["Limones", "limón", "limon"], pt: ["Limões", "limao"], fi: ["Sitruunat", "sitruuna"], nb: ["Sitroner", "sitron"], da: ["Citroner", "citron"], pl: ["Cytryny", "cytryna"], zh: ["柠檬"], ar: ["ليمون"]}],
    ["en:oranges", "kg", {en: ["Oranges", "orange"], sv: ["Apelsiner", "apelsin"], it: ["Arance", "arancia"], de: ["Orangen", "orange"], fr: ["Oranges", "orange"], es: ["Naranjas", "naranja"], pt: ["Laranjas", "laranja"], fi: ["Appelsiinit", "appelsiini"], nb: ["Appelsiner", "appelsin"], da: ["Appelsiner", "appelsin"], pl: ["Pomarańcze", "pomarancza"], zh: ["橙子", "橘子"], ar: ["برتقال"]}],
    ["en:grapes", "kg", {en: ["Grapes"], sv: ["Vindruvor", "druvor"], it: ["Uva"], de: ["Trauben", "weintrauben"], fr: ["Raisin", "raisins"], es: ["Uvas", "uva"], pt: ["Uvas", "uva"], fi: ["Viinirypäleet"], nb: ["Druer"], da: ["Vindruer", "druer"], pl: ["Winogrona"], zh: ["葡萄"], ar: ["عنب"]}],
    ["en:strawberries", "kg", {en: ["Strawberries", "strawberry"], sv: ["Jordgubbar"], it: ["Fragole", "fragola"], de: ["Erdbeeren"], fr: ["Fraises", "fraise"], es: ["Fresas", "fresa"], pt: ["Morangos", "morango"], fi: ["Mansikat", "mansikka"], nb: ["Jordbær"], da: ["Jordbær"], pl: ["Truskawki"], zh: ["草莓"], ar: ["فراولة"]}],
    ["en:garlic", "kg", {en: ["Garlic"], sv: ["Vitlök"], it: ["Aglio"], de: ["Knoblauch"], fr: ["Ail"], es: ["Ajo"], pt: ["Alho"], fi: ["Valkosipuli"], nb: ["Hvitløk"], da: ["Hvidløg"], pl: ["Czosnek"], zh: ["大蒜", "蒜"], ar: ["ثوم"]}],
    ["en:sweet-peppers", "kg", {en: ["Peppers", "bell pepper"], sv: ["Paprika"], it: ["Peperoni", "peperone"], de: ["Paprika"], fr: ["Poivrons", "poivron"], es: ["Pimientos", "pimiento"], pt: ["Pimentos", "pimento", "pimentão"], fi: ["Paprika"], nb: ["Paprika"], da: ["Peberfrugt"], pl: ["Papryka"], zh: ["甜椒", "彩椒"], ar: ["فلفل حلو", "فلفل رومي"]}],
    // frozen kinds (27 Dec)
    ["en:frozen-vegetables", "kg", {en: ["Frozen vegetables"], sv: ["Frysta grönsaker", "djupfrysta grönsaker", "wokgrönsaker"], it: ["Verdure surgelate"], de: ["Tiefkühlgemüse", "TK-Gemüse"], fr: ["Légumes surgelés"], es: ["Verduras congeladas"], pt: ["Legumes congelados"], fi: ["Pakastevihannekset"], nb: ["Frosne grønnsaker"], da: ["Frosne grøntsager"], pl: ["Mrożone warzywa"], zh: ["冷冻蔬菜"], ar: ["خضروات مجمدة"]}],
    ["en:frozen-fruits", "kg", {en: ["Frozen berries", "frozen fruit"], sv: ["Frysta bär", "frysta frukter"], it: ["Frutti di bosco surgelati", "frutta surgelata"], de: ["Tiefkühlbeeren", "TK-Beeren"], fr: ["Fruits rouges surgelés", "fruits surgelés"], es: ["Frutos rojos congelados", "fruta congelada"], pt: ["Frutos vermelhos congelados", "fruta congelada"], fi: ["Pakastemarjat"], nb: ["Frosne bær"], da: ["Frosne bær"], pl: ["Mrożone owoce"], zh: ["冷冻浆果", "冷冻水果"], ar: ["توت مجمد", "فواكه مجمدة"]}],
    ["en:fish-fingers", "kg", {en: ["Fish fingers", "fish sticks"], sv: ["Fiskpinnar"], it: ["Bastoncini di pesce"], de: ["Fischstäbchen"], fr: ["Bâtonnets de poisson", "poisson pané"], es: ["Palitos de pescado", "varitas de merluza"], pt: ["Douradinhos"], fi: ["Kalapuikot"], nb: ["Fiskepinner"], da: ["Fiskepinde"], pl: ["Paluszki rybne"], zh: ["鱼条"], ar: ["أصابع السمك"]}],
    ["en:frozen-pizzas", "piece", {en: ["Frozen pizza"], sv: ["Fryst pizza", "djupfryst pizza"], it: ["Pizza surgelata"], de: ["Tiefkühlpizza"], fr: ["Pizza surgelée"], es: ["Pizza congelada"], pt: ["Pizza congelada"], fi: ["Pakastepizza"], nb: ["Frossenpizza", "frossen pizza"], da: ["Frossen pizza"], pl: ["Mrożona pizza"], zh: ["冷冻披萨"], ar: ["بيتزا مجمدة"]}],
    ["en:ice-creams", "l", {en: ["Ice cream"], sv: ["Glass"], it: ["Gelato", "gelati"], de: ["Speiseeis", "Eiscreme"], fr: ["Glace", "crème glacée"], es: ["Helado"], pt: ["Gelado", "sorvete"], fi: ["Jäätelö"], nb: ["Iskrem"], da: ["Flødeis", "is"], pl: ["Lody"], zh: ["冰淇淋"], ar: ["آيس كريم", "بوظة"]}],
    ["en:french-fries", "kg", {en: ["Frozen fries", "french fries"], sv: ["Pommes frites", "pommes"], it: ["Patatine fritte surgelate", "patatine surgelate"], de: ["Pommes frites"], fr: ["Frites surgelées", "frites"], es: ["Patatas fritas congeladas"], pt: ["Batatas fritas congeladas"], fi: ["Ranskanperunat"], nb: ["Pommes frites"], da: ["Pommes frites"], pl: ["Frytki"], zh: ["冷冻薯条", "薯条"], ar: ["بطاطس مقلية مجمدة"]}],
  ];

  // Every country and territory (ISO 3166-1); the browser writes the names in the reader's language.
  const COUNTRIES = ("AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW " +
    "BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO " +
    "FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP " +
    "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT " +
    "MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW " +
    "SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US " +
    "UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW").split(" ");

  // Kinds that are called by their own name on labels ("Rigatoni", "Basmati"): extra words, any language.
  const KINDS = {"en:pastas": ["spaghetti", "penne", "fusilli", "rigatoni", "farfalle", "linguine", "tagliatelle", "fettuccine", "riccioli",
      "mafalda", "maccheroni", "macaroni", "orecchiette", "conchiglie", "lasagne", "tortiglioni", "paccheri", "bucatini", "gnocchi", "makaroner", "spagetti"],
    "en:rices": ["basmati", "jasmin", "jasmine", "jasminris", "basmatiris", "carnaroli", "arborio", "risotto", "fullkornsris", "långkornigt"],
    "en:coffees": ["bryggkaffe", "espresso", "mellanrost", "mörkrost", "kaffebönor", "pulverkaffe"],
    "en:breads": ["limpa", "baguette", "rågbröd", "formfranska", "knäckebröd", "toast", "ciabatta"],
    "en:cheeses": ["parmigiano", "mozzarella", "cheddar", "grana padano", "pecorino", "herrgård", "präst", "gouda"],
    "en:yogurts": ["filmjölk", "kvarg", "skyr"], "en:butters": ["bregott"], "en:creams": ["vispgrädde", "matlagningsgrädde", "creme fraiche"]};
  for (const item of ITEMS) if (KINDS[item[0]]) item[2].en = item[2].en.concat(KINDS[item[0]]);

  function norm(t) { return String(t || "").toLowerCase().replace(/’/g, "'").split(/\s+/).filter(Boolean).join(" "); }
  // for matching only: "caffè" = "caffe", "mjölk" = "mjolk", "Œufs" = "oeufs"
  function plain(t) { return norm(t).replace(/œ/g, "oe").replace(/æ/g, "ae").replace(/ø/g, "o").replace(/ß/g, "ss").replace(/ł/g, "l")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }

  // A typed word in any of the 13 languages -> an item, wherever the family is. First the whole text
  // ("latte", "olio d'oliva"), then the longest known word inside it ("latte intero" -> milk).
  // langs: the reader's language first, then the country's ("mel" is flour in Norwegian, honey in Portuguese).
  function findItem(word, langs) {
    const w = plain(word);
    if (!w) return null;
    for (const l of (langs || []))
      for (const item of ITEMS)
        if ((item[2][l] || []).some(x => plain(x) === w)) return item;
    for (const item of ITEMS)
      for (const lang in item[2])
        if (item[2][lang].some(x => plain(x) === w)) return item;
    const pad = " " + w.replace(/[^\p{L}\p{N}' ]/gu, " ").replace(/\s+/g, " ") + " ";
    let best = null, len = 0;
    for (const item of ITEMS)
      for (const lang in item[2])
        for (const x of item[2][lang]) {
          const p = plain(x);
          const cjk = /[\u3400-\u9fff]/.test(p);     // Chinese has no spaces between words
          if (p.length > len && (cjk ? w.indexOf(p) >= 0 : pad.indexOf(" " + p + " ") >= 0)) { best = item; len = p.length; }
        }
    return best;
  }

  // The language people write product names in, per country (for the product-name search).
  const COUNTRY_LANG = {SE: "sv", FI: "fi", IT: "it", SM: "it", VA: "it", DE: "de", AT: "de", CH: "de", LI: "de", FR: "fr", BE: "fr",
    LU: "fr", MC: "fr", ES: "es", MX: "es", AR: "es", CO: "es", CL: "es", PE: "es", VE: "es", EC: "es", GT: "es", CU: "es", BO: "es",
    DO: "es", HN: "es", PY: "es", SV: "es", NI: "es", CR: "es", PA: "es", UY: "es", PT: "pt", BR: "pt", AO: "pt", MZ: "pt",
    NO: "nb", DK: "da", PL: "pl", CN: "zh", TW: "zh", HK: "zh", MO: "zh", SG: "zh", SA: "ar", AE: "ar", EG: "ar", MA: "ar", DZ: "ar",
    TN: "ar", JO: "ar", LB: "ar", IQ: "ar", KW: "ar", QA: "ar", BH: "ar", OM: "ar", YE: "ar", LY: "ar", SY: "ar", SD: "ar", PS: "ar"};

  function label(item, lang) { return (item[2][lang] || item[2].en)[0]; }

  function countryName(code, lang) {
    try { return new Intl.DisplayNames([lang, "en"], {type: "region"}).of(code) || code; } catch (e) { return code; }
  }

  function countries(lang) {
    return COUNTRIES.map(c => ({code: c, name: countryName(c, lang)}))
      .sort((a, b) => a.name.localeCompare(b.name, lang));
  }

  function since(days, today) {
    const d = new Date((today || new Date()).getTime() - days * 86400000);
    return d.toISOString().slice(0, 10);
  }

  function query(obj) {
    return Object.keys(obj).map(k => encodeURIComponent(k) + "=" + encodeURIComponent(obj[k])).join("&");
  }

  function pricesUrl(where, what, today) {
    return API + "/prices?" + query(Object.assign({size: 100, order_by: "-date", date__gte: since(RECENT_DAYS, today)}, where, what));
  }

  async function getJson(url, fetcher) {
    const r = await (fetcher || fetch)(url, {headers: {Accept: "application/json"}});
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }

  async function countryCount(code, fetcher) {
    const d = await getJson(API + "/prices?" + query({location__osm_address_country_code: code, size: 1}), fetcher);
    return d.total || 0;
  }

  async function findCity(city, code, fetcher) {
    // the town itself, not the middle of its municipality ("Lerum", not "Lerums kommun")
    let d = await getJson(GEO + "/search?" + query({q: city, countrycodes: code.toLowerCase(), featureType: "settlement", format: "json", limit: 1}), fetcher);
    if (!d.length) d = await getJson(GEO + "/search?" + query({city: city, countrycodes: code.toLowerCase(), format: "json", limit: 1}), fetcher);
    if (!d.length) return null;
    return {lat: +d[0].lat, lon: +d[0].lon, name: d[0].display_name};
  }

  async function whereAmI(lat, lon, fetcher) {
    const d = await getJson(GEO + "/reverse?" + query({lat: lat, lon: lon, format: "json", zoom: 14}), fetcher);
    const a = d.address || {};
    return {code: (a.country_code || "").toUpperCase(), city: a.town || a.village || a.suburb || a.city || a.municipality || ""};
  }

  async function productCodes(text, fetcher) {
    const d = await getJson(API + "/products?" + query({product_name__like: text, order_by: "-price_count", size: 20}), fetcher);
    return (d.items || []).filter(p => p.code && p.price_count).map(p => p.code);
  }

  // place = {code: "SE", lat?, lon?}. With a point on the map: only shops within LOCAL_KM, never further.
  // The whole country only without a point, or when the person asks for it (wide = true).
  // Returns {prices, far}: far = LOCAL_KM, "country", or null (nothing found).
  async function search(place, word, fetcher, today, wide, readerLang) {
    const item = findItem(word, [readerLang, COUNTRY_LANG[place.code]].filter(Boolean));
    let whats;
    let nameWords = null, codesFor = null;
    if (item) {
      whats = [{category_tag: item[0]}, {product__categories_tags__contains: item[0]}];
      nameWords = (item[2][COUNTRY_LANG[place.code] || "en"] || item[2].en).slice(0, 2);   // "prosciutto" in Sweden -> "Skinka"
    } else {
      const codes = await productCodes(word, fetcher);
      codesFor = codes;
      if (!codes.length && (place.lat == null || wide)) return {prices: [], far: null};
      whats = codes.length ? [{product_code__in: codes.join(",")}] : [];
    }
    async function all(where) {
      let found = [];
      for (const what of whats) found = found.concat((await getJson(pricesUrl(where, what, today), fetcher)).items || []);
      return found;
    }
    const local = place.lat != null && place.lon != null && !wide;
    // With an item: if its category has nothing, try products NAMED with the word, as a whole word only
    // ("Mjölk 1,5%" yes; "Mjölkchoklad" and "Filmjölk" no).
    async function allWithNames(where) {
      let found = await all(where);
      if (!found.length && nameWords) {
        const codes = [];
        for (const x of nameWords) for (const c of await productCodes(x, fetcher)) if (codes.indexOf(c) < 0) codes.push(c);
        if (codes.length) {
          const d = await getJson(pricesUrl(where, {product_code__in: codes.slice(0, 30).join(",")}, today), fetcher);
          found = (d.items || []).filter(p => nameWords.some(x => wholeWord((p.product || {}).product_name || p.product_name || "", x)));
        }
      }
      return found;
    }
    if (local) {
      // The country goes with the question too, and the distance is measured here as well:
      // nothing further than LOCAL_KM is ever shown from a local search.
      const limit = place._ring || LOCAL_KM;
      const where = {lat: Math.round(place.lat * 1e4) / 1e4, lon: Math.round(place.lon * 1e4) / 1e4, radius_km: limit};
      if (place.code) where.location__osm_address_country_code = place.code;
      let found = (await allWithNames(where)).filter(p => { const d = km(place, p.location); return d != null && d <= limit + 0.05; });
      const openCount = found.length;
      let sharedCount = 0;
      try {   // + what families scanned with the app
        let shared = await sharedNear(place, item ? item[0] : null, item ? null : codesFor, limit, fetcher).catch(() => []);
        if (!item) {   // a name the app doesn't know as an item ("julmust"): what families scanned by that name
          const seen = new Set(shared.map(p => p.id));
          shared = shared.concat((await sharedByName(place, word, limit, fetcher)).filter(p => !seen.has(p.id)));
        }
        shared = shared.filter(p => { const d = km(place, p.location); return d != null && d <= limit + 0.05; });
        sharedCount = shared.length; found = found.concat(shared);
      } catch (e) {}
      return {prices: found, far: found.length ? limit : null, counts: {open: openCount, shared: sharedCount}};
    }
    if (place.code) {
      const found = await allWithNames({location__osm_address_country_code: place.code});
      if (found.length) return {prices: found, far: "country"};
      return {prices: [], far: null};
    }
    return {prices: [], far: null};
  }

  // ---- prices scanned by families (27 Dec, Giulio: "scan with the phone, write the price automatically,
  // share among the platform"). Kept in our FoodPrices database: shop, product, price, date - no names.
  const DB = "https://aqdqrxizybdxldihxfce.supabase.co/rest/v1/rpc/";
  const DB_KEY = "sb_publishable_1hFnsREcc02JodXSteEhhg_axrppmYw";   // the public browser key; the database allows only its functions
  async function rpc(name, args, fetcher) {
    const r = await (fetcher || fetch)(DB + name, {method: "POST", headers: {apikey: DB_KEY, "Content-Type": "application/json"}, body: JSON.stringify(args || {})});
    if (!r.ok) throw new Error("HTTP " + r.status);
    const t = await (r.text ? r.text() : JSON.stringify(await r.json()));
    return t ? JSON.parse(t) : null;
  }
  // Our scanned prices, shaped like Open Prices' so the same ranking works.
  function sharedToPrice(s) {
    const loc = {id: "s-" + (s.shop_osm || s.shop), osm_name: s.shop, osm_lat: s.lat, osm_lon: s.lon};
    const date = String(s.created || "").slice(0, 10);
    const extra = {offer_text: s.offer_text || null, price_without_discount: s.regular_price != null ? String(s.regular_price) : null};
    if (s.qty && s.qty_unit) return {id: s.id, type: "PRODUCT", price: String(s.price), currency: s.currency, date, price_is_discounted: s.offer,
      product: {product_name: s.name || "", product_quantity: +s.qty, product_quantity_unit: s.qty_unit, quantity: s.size || ""}, location: loc, shared: true, ...extra};
    if (s.unit_price && s.per) return {id: s.id, type: "CATEGORY", price: String(s.unit_price), price_per: {kg: "KILOGRAM", l: "LITER", piece: "UNIT"}[s.per],
      currency: s.currency, date, price_is_discounted: s.offer, product_name: s.name || "", location: loc, shared: true, ...extra};
    return {id: s.id, type: "PRODUCT", price: String(s.price), currency: s.currency, date, product: {product_name: s.name || ""}, location: loc, shared: true};
  }
  async function sharedNear(place, tag, codes, km, fetcher) {
    if (place.lat == null) return [];
    // "Frozen food" shows every frozen kind (fish fingers, frozen pizza, ice cream...) too
    const tags = tag === "en:frozen-foods" ? [tag, "en:frozen-vegetables", "en:frozen-fruits", "en:fish-fingers", "en:frozen-pizzas", "en:ice-creams", "en:french-fries"] : [tag || null];
    const all = await Promise.all(tags.map(t => rpc("price_near", {p_lat: place.lat, p_lon: place.lon, p_km: km, p_item_tag: t, p_codes: codes && codes.length ? codes : null}, fetcher)));
    return all.flatMap(rows => rows || []).map(sharedToPrice);
  }
  async function sharedByName(place, text, km, fetcher) {
    if (place.lat == null || plain(text).length < 3) return [];
    return ((await rpc("price_near_name", {p_lat: place.lat, p_lon: place.lon, p_km: km, p_text: String(text).trim().slice(0, 60)}, fetcher)) || []).map(sharedToPrice);
  }
  async function sharedAdd(p, fetcher) {
    return rpc("price_add", {p_item_tag: p.tag || null, p_code: p.code || null, p_name: p.name || null, p_size: p.size || null,
      p_price: p.price, p_qty: p.qty || null, p_qty_unit: p.qtyUnit || null, p_unit_price: p.unitPrice || null, p_per: p.per || null,
      p_currency: p.currency, p_shop: p.shop, p_shop_osm: p.shopOsm || null, p_lat: p.lat, p_lon: p.lon, p_country: p.country || null,
      p_offer: !!p.offer, p_regular_price: p.regularPrice || null, p_offer_text: p.offerText || null}, fetcher);
  }

  // What a shelf label or a shop's web page says, from the text the phone read off the photo, line by line:
  // {name, size, qty, qtyUnit, price, unitPrice, per, offerPrice, offerUnitPrice, offerText, offer}
  //   "Rigatoni No.50 500g Rummo" -> name + 500 g     "26,50 kr" -> the normal price
  //   "0.5kg (53,00 kr/kg)"       -> normal per kg   "2 för 48 kr" -> offer, 24 each
  //   "Erbj jfr pris 48:00/kg"    -> offer per kg    "Jmf-pris 12,90 kr/l" -> per litre
  function parseTag(text) {
    const t = String(text || "").replace(/\r/g, "").replace(/(?<=\d)[Oo]|[Oo](?=\d)/g, "0");
    const raw = t.split("\n").map(x => x.replace(/\s+/g, " ").trim()).filter(Boolean);
    const lines = [];
    for (let i = 0; i < raw.length; i++) {
      const a = raw[i], b = raw[i + 1] || "";
      const lettersA = (a.match(/\p{L}/gu) || []).length;
      const UI = /^(lägg till|köp|sponsrad|add|buy|aggiungi|in den warenkorb|ajouter|añadir|favoriter|ta bort|visa|lidl plus|plus price|plus-?favoriter|veckans|available|gäller|erbj|extrapris|kampanj|medlemspris|klubbpris)/i;
      const SIZE1 = /\d+(?:[.,]\d+)?\s?(kg|g|gr|ml|cl|dl|l)\b/i;
      if (b && lettersA >= 5 && !/\d[.,:]\d{2}|\d{2,}/.test(a) && /^\d+(?:[.,]\d+)?\s?(kg|g|gr|ml|cl|dl|l)\b/i.test(b) && !/\d[.,:]\d{2}/.test(b)) {
        lines.push(a + " " + b); i++;                                           // "Mezzi Rigatoni Al Bronzo" + "500g Barilla"
      } else if (b && SIZE1.test(a) && lettersA >= 4 && !/\d[.,:]\d{2}|kr|€/i.test(a) && /^[\p{L}' &.-]{2,30}$/u.test(b) && b.split(" ").length <= 3 && !UI.test(b)) {
        lines.push(a + " " + b); i++;                                           // "Rigatoni No.50 500g" + "Rummo"
      } else lines.push(a);
    }
    const num = s => parseFloat(String(s).replace(/\s/g, "").replace(":-", "").replace(":", ".").replace(",", "."));
    const PRICE = /(?<![\d.,])(\d{1,4})\s?([.,:])\s?(\d{2}|-)(?![\d])/g;
    const UNIT = /\/\s*(kg|l|liter|litre|lit|st|styck|pcs|pc|kpl)\b/i;
    const CMP = /\b(jmf|jfr|jämf|compare|vergleich|grundpreis|al kg|al l|per kg|per l|kg-pris|literpris|prix au)/i;
    const OFFERWORD = /\b(erbj|erbjudande|kampanj|extrapris|offer|sale|tilbud|tarjous|offerta|promo|angebot|aktion|rea)\b/i;
    const SIZE = /(\d+(?:[.,]\d+)?)\s?(kg|g|gr|ml|cl|dl|l|liter|litre)\b/i;
    const r = {name: null, size: null, qty: null, qtyUnit: null, price: null, unitPrice: null, per: null,
      offerPrice: null, offerUnitPrice: null, offerText: null, offer: false, text: t};
    const perOf = u => /^(l|liter|litre|lit)$/i.test(u) ? "l" : /^kg$/i.test(u) ? "kg" : "piece";
    let offerCtx = false;
    for (const line of lines) {
      const prices = [...line.matchAll(PRICE)].map(m => num(m[1] + "." + (m[3] === "-" ? "00" : m[3])));
      if (/(^|\s)-\s?\d{1,2}\s?%/.test(line) || /\b(plus price|plus-pris|plus pris|medlemspris|klubbpris|extrapris|rea)\b/i.test(line)) {
        if (!prices.length || /%/.test(line)) {                            // "Lidl Plus Price -38%"
          const pct = line.match(/-\s?\d{1,2}\s?%/);
          const who = /lidl plus|plus price/i.test(line) ? "Lidl Plus" : /medlem|klubb|stammis/i.test(line) ? line.replace(/-\s?\d.*$/, "").trim() : "";
          if (pct || who) r.offerText = [who || r.offerText, pct ? pct[0].replace(/\s/g, "") : ""].filter(Boolean).join(" ").slice(0, 60);
          offerCtx = true;
          if (!prices.length) continue;
        }
      }
      const until = line.match(/(\d{1,2})[./](\d{1,2})\.?\s*[-–]\s*(\d{1,2})[./](\d{1,2})/);   // "Available 21.12 - 27.12"
      if (until && !/kr|€|\$/.test(line)) { r.until = until[3] + "." + until[4]; continue; }
      const multi = line.match(/(\d)\s*(?:st\s*)?(?:för|for|x|per|pour|per\s*la)\s*(\d{1,4}(?:[.,:]\d{2})?)\s*(kr|€|eur|:-|sek|\$|£)?/i);
      if (multi && +multi[1] > 1 && +multi[1] < 10) {                    // "2 för 48 kr"
        r.offerPrice = Math.round(num(multi[2]) / +multi[1] * 100) / 100;
        const who = /^(Lidl Plus|Medlemspris|Klubbpris|Stammispris)/i.exec(r.offerText || "");
        r.offerText = ((who ? who[0] + " " : "") + multi[0].trim().replace(/\s+/g, " ")).slice(0, 60);
        if (!/kr|€|:-|\$|£/i.test(r.offerText)) r.offerText += "";
        offerCtx = true; continue;
      }
      if (/\b(ord\.?\s*pris|ordinarie|normalpris|ord\.?\s*:|normal price|prezzo normale|normalpreis)\b/i.test(line) && prices.length && !/jmf|jfr/i.test(line)) {
        r.price = prices[0]; offerCtx = false; continue;                    // "Ord.pris 17,50 kr/st"
      }
      const unitM = line.match(UNIT);
      if ((CMP.test(line) || unitM) && prices.length) {                   // a price per kg / litre / piece
        const per = unitM ? perOf(unitM[1]) : null;
        if (!/\bord\b/i.test(line) && (OFFERWORD.test(line) || (offerCtx && !/\(/.test(line)))) { r.offerUnitPrice = prices[0]; r.offerPer = per; }
        else if (r.unitPrice == null) { r.unitPrice = prices[0]; r.per = per; }
        // a size can sit on the same line: "0.5kg (53,00 kr/kg)"
        const sz = line.replace(/\(.*$/, "").match(SIZE);
        if (sz && r.qty == null) setSize(sz);
        offerCtx = false; continue;
      }
      if (OFFERWORD.test(line) && prices.length) {                         // "Extrapris 20,00 kr"
        r.offerPrice = prices[0]; r.offerText = line.slice(0, 60); offerCtx = true; continue;
      }
      // the product line: letters + a size, no price ("Rigatoni No.50 500g Rummo", "Mellanmjölk 1,5% 1,5l Falköpings Mejeri")
      const sz = line.match(SIZE), letters = (line.match(/\p{L}/gu) || []).length;
      if (!r.name && sz && letters >= 5 && !/\bkr\b|€|\$|£/i.test(line) && !prices.length) {
        r.name = line.slice(0, 120); setSize(sz); continue;
      }
      if (prices.length && offerCtx && r.offerPrice == null) { r.offerPrice = prices[0]; offerCtx = false; continue; }
      if (prices.length && r.price == null && !/%/.test(line.replace(/\d+[,.]\d%/, ""))) r.price = prices[0];
      // a size alone on its line, after the price ("5 dl", "600 g")
      const alone = line.match(/^(\d+(?:[.,]\d+)?)\s?(kg|g|gr|ml|cl|dl|l|liter)\.?$/i);
      if (alone && r.qty == null) { setSize(alone); continue; }
      // a name without a size ("Svensk potatis", "Gräddfil 12%")
      const stop = /^(lidl plus|plus-?favoriter|veckans|available|gäller|sponsrad|lägg till|erbjudande|offers?|coupons?|leaflet|account|home|erbjudanden|favoriter|recept|listor)\b/i;
      if (!r.name && !prices.length && (line.match(/\p{L}/gu) || []).length >= 5 && !stop.test(line) && !/kr\b|€|\$|:-/i.test(line)) r.nameGuess = r.nameGuess || line.slice(0, 120);
      offerCtx = false;
    }
    function setSize(m) {
      let q = num(m[1]); const u = m[2].toLowerCase();
      if (u === "kg") { q *= 1000; r.qtyUnit = "g"; } else if (u === "g" || u === "gr") r.qtyUnit = "g";
      else if (u === "cl") { q *= 10; r.qtyUnit = "ml"; } else if (u === "dl") { q *= 100; r.qtyUnit = "ml"; }
      else if (u === "ml") r.qtyUnit = "ml"; else { q *= 1000; r.qtyUnit = "ml"; }
      r.qty = Math.round(q); r.size = m[0].replace(/\s+/g, "");
    }
    if (!r.per && r.offerPer) r.per = r.offerPer;
    if (!r.name && r.nameGuess) r.name = r.nameGuess;
    delete r.nameGuess;
    if (r.offerPrice == null && r.offerUnitPrice != null && r.qty == null) r.offerPrice = r.offerUnitPrice;   // "7,90 kr/kg"
    if (r.price == null && r.unitPrice != null && r.qty == null && r.offerPrice != null) r.price = r.unitPrice; // "12,90 kr/kg" before
    if (r.until && (r.offerPrice != null || r.offerText)) r.offerText = ((r.offerText || "") + " → " + r.until).trim().slice(0, 60);
    if (r.price == null && r.unitPrice != null && r.offerPrice == null) r.price = r.unitPrice;
    r.offer = r.offerPrice != null || OFFERWORD.test(t);
    return r;
  }

  // A page with many products (a shop's category page): Tesseract's lines with their boxes -> one text per
  // product card. Lines are put in columns by where they stand, each column read top to bottom, and a new
  // card starts at each product-name line. Cards without a name or a price are left out.
  // lines: [{text, bbox: {x0, y0, x1, y1}}]
  function cardsFromLines(lines) {
    const SIZE = /(\d+(?:[.,]\d+)?)\s?(kg|g|gr|ml|cl|dl|l|liter)\b/i;
    const L = (lines || []).map(l => ({text: String(l.text || "").trim(), x0: l.bbox.x0, x1: l.bbox.x1, y0: l.bbox.y0, y1: l.bbox.y1}))
      .filter(l => l.text && l.x1 > l.x0);
    if (!L.length) return [];
    // only the product area: from a few lines above the first price down (headers and menus sit above it)
    const PRICEISH0 = /\d[.,:]\d{2}|\d\s*(för|for|x)\s*\d|\d+:-|ord\.?\s*pris/i;
    const heights = L.map(l => l.y1 - l.y0).sort((a, b) => a - b), lh = heights[Math.floor(heights.length / 2)] || 20;
    const anchors = L.filter(l => PRICEISH0.test(l.text));
    if (anchors.length >= 2) {
      const top = Math.min(...anchors.map(a => a.y0)) - lh * 6;
      for (let i = L.length - 1; i >= 0; i--) if (L[i].y1 < top) L.splice(i, 1);
    }
    const widths = L.map(l => l.x1 - l.x0).sort((a, b) => a - b);
    const typical = widths[Math.floor(widths.length / 2)] || 1;
    // columns: a line joins the column it overlaps most (wide lines, like page headers, are left out)
    const cols = [];
    for (const l of L.filter(l => l.x1 - l.x0 <= typical * 1.8).sort((a, b) => a.x0 - b.x0)) {
      let best = null, ov = 0;
      for (const c of cols) {
        const o = Math.min(c.x1, l.x1) - Math.max(c.x0, l.x0);
        if (o > ov) { ov = o; best = c; }
      }
      if (best && ov >= 0.4 * Math.min(l.x1 - l.x0, best.x1 - best.x0)) { best.lines.push(l); best.x0 = Math.min(best.x0, l.x0); best.x1 = Math.max(best.x1, l.x1); }
      else cols.push({x0: l.x0, x1: l.x1, lines: [l]});
    }
    const cards = [];
    const PRICEISH = /\d[.,:]\d{2}|\d\s*(för|for|x)\s*\d|\d+:-/i;
    for (const c of cols.sort((a, b) => a.x0 - b.x0)) {
      // pieces at the same height in one card are one line again ("3 for" + "48 kr" -> "3 for 48 kr")
      const byY = c.lines.sort((a, b) => a.y0 - b.y0), merged = [];
      for (const l of byY) {
        const h = l.y1 - l.y0, last = merged[merged.length - 1];
        if (last && Math.abs((last.y0 + last.y1) / 2 - (l.y0 + l.y1) / 2) < Math.max(h, last.y1 - last.y0) * 0.6) {
          const parts = [last, l].sort((a, b) => a.x0 - b.x0);
          merged[merged.length - 1] = {text: parts[0].text + " " + parts[1].text, x0: Math.min(last.x0, l.x0), x1: Math.max(last.x1, l.x1),
            y0: Math.min(last.y0, l.y0), y1: Math.max(last.y1, l.y1)};
        } else merged.push(l);
      }
      let cur = null;
      const flush = () => { if (cur && cur.length) cards.push(cur.map(l => l.text).join("\n")); cur = null; };
      for (let i = 0; i < merged.length; i++) {
        const l = merged[i], letters = (l.text.match(/\p{L}/gu) || []).length;
        const stop = /^(lidl plus|plus-?favoriter|veckans|available|gäller|sponsrad|lägg till|ord\.?\s*pris|erbj|-\s?\d)/i;
        const nameLike = letters >= 5 && !/\d[.,:]\d{2}|kr\b|:-/.test(l.text) && !stop.test(l.text);
        // a card starts at a name with a price a few lines below it (menus and headers above the products have none)
        const priceSoon = merged.slice(i + 1, i + 6).some(x => PRICEISH.test(x.text));
        if (nameLike && priceSoon && (!cur || cur.some(x => PRICEISH.test(x.text)))) { flush(); cur = []; }
        if (cur) cur.push(l);
      }
      flush();
    }
    return cards.map(parseTag).filter(r => r.name && (r.price != null || r.offerPrice != null));
  }

  // A real photo of a grid: the reader often gives one line straight across all the cards. From its single
  // words (with boxes) we build lines again: words on the same height, split where the gap between two
  // words is wide (the space between two cards). words: [{text, bbox: {x0, y0, x1, y1}}]
  function linesFromWords(words) {
    const W = (words || []).map(w => ({text: String(w.text || "").trim(), x0: w.bbox.x0, x1: w.bbox.x1, y0: w.bbox.y0, y1: w.bbox.y1}))
      .filter(w => w.text && w.x1 > w.x0 && w.y1 > w.y0).sort((a, b) => (a.y0 + a.y1) - (b.y0 + b.y1));
    const rows = [];
    for (const w of W) {
      const h = w.y1 - w.y0, cy = (w.y0 + w.y1) / 2;
      const row = rows.find(r => Math.abs(r.cy - cy) < Math.max(h, r.h) * 0.5);
      if (row) { row.words.push(w); row.h = Math.max(row.h, h); } else rows.push({cy, h, words: [w]});
    }
    const out = [];
    for (const r of rows) {
      const ws = r.words.sort((a, b) => a.x0 - b.x0);
      let seg = [ws[0]];
      const push = () => out.push({text: seg.map(x => x.text).join(" "), bbox: {x0: seg[0].x0, x1: seg[seg.length - 1].x1,
        y0: Math.min(...seg.map(x => x.y0)), y1: Math.max(...seg.map(x => x.y1))}});
      for (let i = 1; i < ws.length; i++) {
        const gap = ws[i].x0 - ws[i - 1].x1, h = Math.max(ws[i].y1 - ws[i].y0, ws[i - 1].y1 - ws[i - 1].y0);
        if (gap > Math.max(h * 2.2, 36)) { push(); seg = [ws[i]]; } else seg.push(ws[i]);
      }
      push();
    }
    return out;
  }

  // Which shop the photo is from, if its name is written on it ("ICA Kvantum Lerum" at the top of ICA's page).
  function detectShop(text, shops) {
    const t = " " + plain(text).replace(/[^\p{L}\p{N}]+/gu, " ") + " ";
    let best = null, score = 0;
    for (const s of shops || []) {
      const words = plain(s.name).replace(/[^\p{L}\p{N}]+/gu, " ").split(" ").filter(w => w.length > 1);
      if (!words.length) continue;
      const hit = words.filter(w => t.indexOf(" " + w + " ") >= 0).length;
      const sc = hit === words.length ? 10 + words.length : hit / words.length >= 0.66 && hit >= 2 ? hit : 0;
      if (sc > score) { best = s; score = sc; }
    }
    // Only the chain is named ("Lidl Plus Offers"): its nearest shop - but ONLY for chains with one price
    // in every shop. ICA and Coop shops each have their own prices, so for them we never guess.
    const SAME_PRICE = ["lidl", "willys", "aldi", "netto", "hemköp", "hemkop", "rema", "kiwi", "walmart", "costco", "mercadona"];
    if (!best) {
      for (const s of shops || []) {
        const brand = plain(s.name).split(/[^\p{L}\p{N}]+/u)[0];
        if (SAME_PRICE.indexOf(brand) >= 0 && t.indexOf(" " + brand + " ") >= 0) return s;
      }
    }
    return best;
  }

  // Guess the item from what the label says, also inside long words ("Mellanmjölk" -> milk).
  function guessItem(text, langs) {
    const t = plain(text);
    let best = null, len = 3;
    const order = (langs || []).concat(Object.keys(ITEMS[0][2]));
    for (const l of order) for (const item of ITEMS) for (const w of (item[2][l] || [])) {
      const p = plain(w);
      if (p.length > len && t.indexOf(p) >= 0) { best = item; len = p.length; }
    }
    return best;
  }

  // A barcode -> the product's name, size and our item, from Open Food Facts (free, worldwide).
  async function productInfo(code, fetcher) {
    const d = await getJson("https://world.openfoodfacts.org/api/v2/product/" + encodeURIComponent(code) +
      ".json?fields=product_name,brands,quantity,product_quantity,product_quantity_unit,categories_tags", fetcher);
    if (!d || d.status !== 1 || !d.product) return null;
    const p = d.product, tags = p.categories_tags || [];
    const item = ITEMS.find(i => tags.indexOf(i[0]) >= 0) || null;
    let unit = (p.product_quantity_unit || "").toLowerCase();
    if (!unit && p.product_quantity) unit = /ml|cl|\bl\b|liter/i.test(p.quantity || "") ? "ml" : "g";
    return {code, name: [p.brands && p.brands.split(",")[0], p.product_name].filter(Boolean).join(" "), size: p.quantity || "",
      qty: +p.product_quantity || null, qtyUnit: unit === "ml" || unit === "g" ? unit : null, tag: item ? item[0] : null};
  }

  // The shops right where you stand (OpenStreetMap: supermarkets, convenience and food shops), nearest first.
  // radius 400 m = "the shop I'm standing in"; 10 km = "a shop near home" (a price seen on the shop's website).
  async function shopsHere(lat, lon, fetcher, radius) {
    const rad = Math.round(radius || 400), kinds = radius > 1000 ? "supermarket|convenience|grocery|wholesale" : "supermarket|convenience|grocery|greengrocer|butcher|bakery|deli|general|wholesale";
    const q = `[out:json][timeout:20];(node(around:${rad},${lat},${lon})[shop~"^(${kinds})$"];` +
      `way(around:${rad},${lat},${lon})[shop~"^(${kinds})$"];);out center 60;`;
    const r = await (fetcher || fetch)("https://overpass-api.de/api/interpreter", {method: "POST", body: "data=" + encodeURIComponent(q),
      headers: {"Content-Type": "application/x-www-form-urlencoded"}});
    const d = await r.json();
    return (d.elements || []).map(e => {
      const la = e.lat != null ? e.lat : (e.center || {}).lat, lo = e.lon != null ? e.lon : (e.center || {}).lon, t = e.tags || {};
      return {osm: e.type + "/" + e.id, name: [t.brand && (t.name || "").indexOf(t.brand) < 0 ? t.brand : "", t.name || t.brand || ""].filter(Boolean).join(" ") || "?",
        lat: la, lon: lo, km: km({lat, lon}, {osm_lat: la, osm_lon: lo})};
    }).filter(s => s.lat != null).sort((a, b) => a.km - b.km);
  }

  // How much a price is per kg / litre / piece, for a product of qty grams or millilitres.
  function perUnit(price, qty, qtyUnit) {
    if (!price || !qty || !qtyUnit) return null;
    return {unitPrice: Math.round(price / (qty / 1000) * 100) / 100, per: qtyUnit === "ml" ? "l" : "kg"};
  }

  const CURRENCY = {SE: "SEK", NO: "NOK", DK: "DKK", PL: "PLN", GB: "GBP", US: "USD", CA: "CAD", AU: "AUD", NZ: "NZD", CH: "CHF",
    CN: "CNY", JP: "JPY", IN: "INR", BR: "BRL", MX: "MXN", SA: "SAR", AE: "AED", EG: "EGP", MA: "MAD", ZA: "ZAR", NG: "NGN",
    KE: "KES", TR: "TRY", IL: "ILS", CZ: "CZK", HU: "HUF", RO: "RON", BG: "BGN", IS: "ISK", KR: "KRW", ID: "IDR", TH: "THB",
    VN: "VND", PH: "PHP", MY: "MYR", SG: "SGD", HK: "HKD", TW: "TWD", AR: "ARS", CL: "CLP", CO: "COP", PE: "PEN", RU: "RUB", UA: "UAH", PK: "PKR", BD: "BDT"};
  const EURO = "AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK MC SM VA AD ME XK".split(" ");
  function currencyOf(code) { return CURRENCY[code] || (EURO.indexOf(code) >= 0 ? "EUR" : "USD"); }

  // ---- chain prices (27 Dec): chains whose own website prices are read once a night (tools/collect_*.py)
  // into data/<country>-<chain>.json, for chains with the same price in every shop. The shops themselves
  // come from OpenStreetMap: every shop of that chain within LOCAL_KM gets the chain's price.
  const CHAINS = {SE: [{file: "data/se-willys.json", brand: "Willys"}]};
  const chainCache = {};
  async function chainData(file, fetcher) {
    if (!(file in chainCache)) chainCache[file] = getJson(file + "?d=" + new Date().toISOString().slice(0, 10), fetcher).catch(() => null);
    return chainCache[file];
  }
  async function chainShops(place, brand, fetcher) {
    const key = brand + "|" + place.lat.toFixed(3) + "|" + place.lon.toFixed(3);
    if (!(key in chainCache)) {
      const d = 0.15, box = [place.lon - d * 1.8, place.lat + d, place.lon + d * 1.8, place.lat - d].join(",");
      chainCache[key] = getJson(GEO + "/search?" + query({q: brand, viewbox: box, bounded: 1, limit: 20, format: "json",
        countrycodes: (place.code || "").toLowerCase()}), fetcher).catch(() => []);
    }
    const found = await chainCache[key];
    return (found || []).filter(s => (s.display_name || s.name || "").toLowerCase().indexOf(brand.toLowerCase()) >= 0)
      .map(s => ({id: "osm-" + (s.osm_id || s.place_id), name: s.name || brand, lat: +s.lat, lon: +s.lon,
        city: ((s.display_name || "").split(",")[2] || "").trim()}))
      .map(s => Object.assign(s, {km: km(place, {osm_lat: s.lat, osm_lon: s.lon})}))
      .filter(s => s.km != null && s.km <= LOCAL_KM + 0.05);
  }
  // Rows like cheapestPerShop's, for every nearby shop of every chain that has prices for this item.
  // For the "what was checked" line: when each chain's file was last made (or null = not yet).
  async function chainStatus(place, fetcher) {
    const out = [];
    for (const c of (CHAINS[place.code] || [])) { const d = await chainData(c.file, fetcher); out.push({brand: c.brand, updated: d && d.updated}); }
    return out;
  }
  async function chainRows(place, item, fetcher) {
    if (!item || place.lat == null || !CHAINS[place.code]) return [];
    const rows = [];
    for (const c of CHAINS[place.code]) {
      const data = await chainData(c.file, fetcher);
      const it = data && data.items && data.items[item[0]];
      if (!it || !it.products || !it.products.length) continue;
      const best = it.products[0];
      for (const s of await chainShops(place, c.brand, fetcher)) {
        const name = s.name.toLowerCase().indexOf(c.brand.toLowerCase()) >= 0 ? s.name : c.brand + " " + s.name;
        rows.push({id: s.id, shop: name, city: s.city, km: s.km, price: best.compare, currency: data.currency,
          per: best.unit, paid: best.price, product: [best.brand, best.name].filter(Boolean).join(" "), size: best.size,
          date: (data.updated || "").slice(0, 10), offer: best.offer, source: it.search, chain: c.brand});
      }
    }
    return rows;
  }

  // Open Prices rows + chain rows, one per shop (a chain's nightly price wins over an older one
  // someone typed for the same shop), cheapest first.
  function mergeRows(rows, extra) {
    if (!extra.length) return rows;
    const norm2 = t => plain(t).replace(/[^\p{L}\p{N}]+/gu, "");
    const taken = new Set(extra.map(r => norm2(r.shop)));
    const all = rows.filter(r => !taken.has(norm2(r.shop))).concat(extra);
    return all.sort((a, b) => ((a.per == null) - (b.per == null)) || a.price - b.price);
  }

  // Nothing within LOCAL_KM: one hint line - the closest shop further away that has a price, with its cheapest.
  async function nearest(place, word, fetcher, today, readerLang) {
    if (place.lat == null || place.lon == null) return null;
    for (const ring of NEAREST_RINGS) {
      const r = await search(Object.assign({}, place, {_ring: ring}), word, fetcher, today, false, readerLang);
      const item = findItem(word, [readerLang, COUNTRY_LANG[place.code]].filter(Boolean));
      const rows = topRows(r.prices, place, item ? item[1] : null).filter(x => x.km != null);
      if (rows.length) return rows.sort((a, b) => a.km - b.km || a.price - b.price)[0];
    }
    return null;
  }

  function wholeWord(name, word) {
    const n = " " + plain(name).replace(/[^\p{L}\p{N}]+/gu, " ") + " ", w = plain(word);
    return /[\u3400-\u9fff]/.test(w) ? n.indexOf(w) >= 0 : n.indexOf(" " + w + " ") >= 0;
  }

  function shops(prices) {
    const ids = new Set();
    for (const p of prices) if (comparable(p)[0] != null) ids.add((p.location || {}).id || p.location_id);
    return ids.size;
  }

  function comparable(p) {
    const price = parseFloat(p.price);
    if (!isFinite(price)) return [null, null];
    if (p.type === "CATEGORY") return [price, {KILOGRAM: "kg", LITER: "l", UNIT: "piece"}[(p.price_per || "").toUpperCase()] || "piece"];
    const prod = p.product || {};
    const qty = parseFloat(prod.product_quantity), unit = (prod.product_quantity_unit || "").toLowerCase();
    if (qty > 0) {
      if (unit === "g" || unit === "") return [price / (qty / 1000), "kg"];
      if (unit === "ml") return [price / (qty / 1000), "l"];
    }
    return [price, null];
  }

  function shopName(loc) {
    loc = loc || {};
    const brand = (loc.osm_brand || "").trim(), name = (loc.osm_name || "").trim();
    if (brand && name && name.toLowerCase().indexOf(brand.toLowerCase()) < 0) return brand + " " + name;
    return name || brand || "?";
  }

  function km(place, loc) {
    if (!place || place.lat == null || !loc || loc.osm_lat == null) return null;
    const r = Math.PI / 180, la1 = place.lat * r, la2 = +loc.osm_lat * r;
    const a = Math.sin((la2 - la1) / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin((+loc.osm_lon - place.lon) * r / 2) ** 2;
    return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  // One row per shop with its lowest comparable price, cheapest first; unknown sizes last.
  function cheapestPerShop(prices, place, wantUnit) {
    const best = new Map(), seen = new Set();
    for (const p of prices) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      const [value, per] = comparable(p);
      if (value == null) continue;
      const loc = p.location || {}, prod = p.product || {};
      const key = [loc.id || p.location_id, p.currency, per].join("|");
      const row = {id: loc.id || p.location_id, shop: shopName(loc), city: loc.osm_address_city || "", km: km(place, loc), price: value,
        currency: p.currency || "", per: per, paid: parseFloat(p.price), product: prod.product_name || p.product_name || "",
        size: prod.quantity || "", date: p.date || "", offer: !!p.price_is_discounted, offerText: p.offer_text || "",
        regular: p.price_without_discount != null ? parseFloat(p.price_without_discount) : null};
      const old = best.get(key);
      if (!old || value < old.price || (value === old.price && row.date > old.date)) best.set(key, row);
    }
    const group = r => r.per == null ? 2 : (wantUnit && r.per !== wantUnit ? 1 : 0);
    return [...best.values()].sort((a, b) => group(a) - group(b) || a.currency.localeCompare(b.currency) || a.price - b.price);
  }

  // At least TOP lines to show: one per shop (cheapest first), and if there are fewer shops than TOP,
  // the next cheapest products of those shops fill up ("another pasta at the same Lidl").
  function topRows(prices, place, wantUnit) {
    if (wantUnit) prices = prices.filter(p => comparable(p)[1] === wantUnit);
    const rows = cheapestPerShop(prices, place, wantUnit);
    if (rows.length >= TOP) return rows;
    const shown = new Set(rows.map(r => r.id + "|" + r.product + "|" + r.price));
    const more = [];
    for (const p of prices) {
      const one = cheapestPerShop([p], place, wantUnit)[0];
      if (!one) continue;
      const k = one.id + "|" + one.product + "|" + one.price;
      if (shown.has(k)) continue;
      shown.add(k); more.push(one);
    }
    const order = (a, b) => ((a.per == null) - (b.per == null)) || ((wantUnit && a.per !== wantUnit) - (wantUnit && b.per !== wantUnit)) || a.price - b.price;
    return rows.concat(more.sort(order).slice(0, TOP - rows.length));
  }

  // Shopping list (27 Dec, Giulio: "suggest the best store by the best average price").
  // lists = [{word, unit, rows}] with rows from cheapestPerShop. For each item a shop's price is compared
  // with the cheapest shop for that item (1.00 = the cheapest, 1.10 = 10 % more). The best shop has the
  // most items of the list; between equals, the lowest average. Only prices in the same unit and money count.
  function bestShop(lists) {
    const shops = new Map(), cheapest = [], missing = [];
    for (const l of lists) {
      const rows = l.rows.filter(r => r.per != null && (!l.unit || r.per === l.unit));
      if (!rows.length) { missing.push(l.word); continue; }
      const cur = rows[0].currency, same = rows.filter(r => r.currency === cur);
      const low = Math.min(...same.map(r => r.price));
      cheapest.push({word: l.word, row: same.find(r => r.price === low)});
      for (const r of same) {
        const k = r.id + "|" + r.shop;
        if (!shops.has(k)) shops.set(k, {shop: r.shop, city: r.city, km: r.km, items: [], ratios: []});
        const s = shops.get(k);
        s.items.push(l.word); s.ratios.push(low > 0 ? r.price / low : 1);
      }
    }
    const ranked = [...shops.values()].map(s => Object.assign(s, {
      count: s.items.length, above: Math.round((s.ratios.reduce((a, b) => a + b, 0) / s.ratios.length - 1) * 100)}))
      .sort((a, b) => b.count - a.count || a.above - b.above || (a.km || 0) - (b.km || 0));
    return {ranked, cheapest, missing, asked: lists.length};
  }

  function money(v, cur) {
    if (typeof v !== "number" || !isFinite(v)) return "";      // an offer without a price of its own ("2 för 50")
    const t = v >= 100 ? Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") : v.toFixed(2);
    return (t + " " + (cur || "")).trim();
  }

  const P = {API, GEO, ADD_URL, RECEIPT_URL, nearest, parseTag, cardsFromLines, linesFromWords, detectShop, guessItem, productInfo, shopsHere, perUnit, currencyOf, sharedAdd, sharedNear, sharedByName, sharedToPrice, CHAINS, chainRows, chainStatus, mergeRows, LOCAL_KM, RINGS, TOP, BUTTONS, COUNTRY_LANG, plain, ITEMS, COUNTRIES, norm, findItem, label, countryName, countries, pricesUrl, countryCount,
    findCity, whereAmI, productCodes, search, bestShop, topRows, wholeWord, comparable, shopName, km, cheapestPerShop, money};
  if (typeof module !== "undefined" && module.exports) module.exports = P; else root.FoodPrices = P;
})(typeof self !== "undefined" ? self : this);
