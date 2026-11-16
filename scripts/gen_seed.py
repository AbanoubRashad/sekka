"""Generates supabase/seed.sql for Sekka with deterministic UUIDs."""
import uuid, sys

NS = uuid.UUID("5e44a000-0000-4000-8000-000000000000")
def uid(*parts):
    return str(uuid.uuid5(NS, "/".join(str(p) for p in parts)))

def q(s):
    return "null" if s is None else "'" + str(s).replace("'", "''") + "'"

PASSWORD = "sekka-demo-2026"

import re
def slugify(t):
    return re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")

def dish_photo(name_en):
    """Sample photos live in public/sample/dishes (see scripts/sample-photos.json)."""
    return f"/sample/dishes/{slugify(name_en)}.webp"

zones = [
    # slug, ar, en, (lng_min, lat_min, lng_max, lat_max), base fee EGP, per km EGP
    ("october", "٦ أكتوبر", "6th of October", (30.90, 29.93, 31.00, 30.01), 15, 3),
    ("sheikh-zayed", "الشيخ زايد", "Sheikh Zayed", (30.95, 30.01, 31.02, 30.08), 15, 3),
    ("mohandessin", "المهندسين", "Mohandessin", (31.190, 30.045, 31.215, 30.070), 12, 3),
    ("dokki", "الدقي", "Dokki", (31.200, 30.028, 31.228, 30.045), 12, 3),
    ("imbaba", "إمبابة", "Imbaba", (31.195, 30.070, 31.225, 30.095), 10, 3),
]

M = {  # cuisine -> list of (cat_ar, cat_en, [(ar, en, desc_ar, desc_en, price, popular, options_key)])
    "koshary": [
        ("الأكثر طلبًا", "Popular", [
            ("كشري جامبو", "Jumbo Koshary", "رز وعدس ومكرونة، صلصة وشطة ودقة، وبصل مقرمش", "Rice, lentils and pasta with tomato sauce, chili, garlic vinegar and crispy onions", 65, True, "koshary_size"),
            ("كشري بالكبدة", "Koshary with Liver", "كشري وسط وفوقه كبدة إسكندراني", "Medium koshary topped with Alexandrian liver", 85, True, None),
        ]),
        ("كشري", "Koshary", [
            ("كشري وسط", "Medium Koshary", "الطبق الأصلي بالحجم اللي يكفي واحد", "The classic, sized for one", 45, False, "koshary_extras"),
            ("كشري سادة", "Plain Koshary", "من غير صلصة، والصلصة على جنب", "Sauce on the side", 40, False, None),
        ]),
        ("طواجن وحلو", "Casseroles & Desserts", [
            ("طاجن مكرونة باللحمة", "Baked Pasta with Mince", "مكرونة في الفرن بصلصة طماطم ولحمة مفرومة", "Oven-baked pasta with tomato sauce and minced beef", 95, False, None),
            ("رز بلبن", "Rice Pudding", "معمول في البيت وفوقه مكسرات", "Homemade, topped with nuts", 30, False, None),
        ]),
    ],
    "feteer": [
        ("فطير حادق", "Savory Feteer", [
            ("فطير مشكل جبن", "Mixed Cheese Feteer", "رومي وموتزاريلا وفيتا", "Roumy, mozzarella and feta", 120, True, "feteer_size"),
            ("فطير سجق", "Sausage Feteer", "سجق إسكندراني وفلفل ألوان", "Alexandrian sausage and peppers", 135, False, "feteer_size"),
        ]),
        ("فطير حلو", "Sweet Feteer", [
            ("فطير مشلتت بالعسل", "Meshaltet with Honey", "مشلتت سخن وعسل نحل وقشطة", "Flaky feteer with honey and clotted cream", 110, True, None),
            ("فطير نوتيلا", "Nutella Feteer", "نوتيلا وموز", "Nutella and banana", 125, False, None),
        ]),
    ],
    "grills": [
        ("مشويات", "Grills", [
            ("كفتة ربع كيلو", "Kofta 250g", "كفتة على الفحم مع طحينة وسلطة", "Charcoal kofta with tahini and salad", 210, True, "grill_side"),
            ("ريش ضاني", "Lamb Chops", "ريش متبلة على الفحم", "Marinated charcoal lamb chops", 380, False, "grill_side"),
            ("نص فرخة مشوية", "Half Grilled Chicken", "متبلة بالليمون والتوابل", "Lemon and spice marinade", 190, True, "grill_side"),
        ]),
        ("مقبلات", "Sides", [
            ("طحينة", "Tahini", "طحينة بالليمون والكمون، تتغمس بالعيش", "Tahini with lemon and cumin, for dipping", 20, False, None),
            ("بابا غنوج", "Baba Ghanoush", "باذنجان مشوي على الفحم بالطحينة وزيت الزيتون", "Charcoal-roasted eggplant with tahini and olive oil", 30, False, None),
        ]),
    ],
    "foul": [
        ("فول", "Foul", [
            ("فول بالزيت الحار", "Foul with Hot Oil", "فول مدمس بالزيت الحار والكمون، ومعاه عيش بلدي", "Fava beans with spicy oil", 25, True, None),
            ("فول إسكندراني", "Alexandrian Foul", "بالطماطم والفلفل والبصل", "With tomato, pepper and onion", 30, False, None),
        ]),
        ("فلافل وسندوتشات", "Falafel & Sandwiches", [
            ("طعمية محشية", "Stuffed Falafel", "٥ حبات", "5 pieces", 25, True, None),
            ("سندوتش بطاطس", "Fries Sandwich", "عيش بلدي محشي بطاطس مقرمشة وطحينة", "Baladi bread stuffed with crispy fries and tahini", 20, False, None),
            ("سندوتش بيض بسطرمة", "Egg & Pastrami Sandwich", "بيض أومليت وبسطرمة في عيش فينو", "Omelette and pastrami in fino bread", 45, False, None),
        ]),
    ],
    "pizza": [
        ("بيتزا", "Pizza", [
            ("بيتزا مارجريتا", "Margherita", "صلصة طماطم وموتزاريلا وريحان", "Tomato, mozzarella, basil", 150, True, "pizza_size"),
            ("بيتزا بيبروني", "Pepperoni", "صوص طماطم وموتزاريلا وبيبروني بقري", "Tomato sauce, mozzarella and beef pepperoni", 190, True, "pizza_size"),
            ("بيتزا خضار", "Veggie", "فلفل ومشروم وزيتون وبصل", "Peppers, mushroom, olives, onion", 165, False, "pizza_size"),
        ]),
        ("باستا", "Pasta", [
            ("فوتشيني ألفريدو", "Fettuccine Alfredo", "فوتشيني بصوص الكريمة والبارميزان", "Fettuccine in a cream and parmesan sauce", 160, False, None),
        ]),
    ],
    "burgers": [
        ("برجر", "Burgers", [
            ("كلاسيك برجر", "Classic Burger", "١٥٠ جم، شيدر وصوص خاص", "150g, cheddar, house sauce", 175, True, "burger_extras"),
            ("سماش دبل", "Double Smash", "قطعتين لحم سماش وجبنة شيدر وصوص البيت", "Two smashed beef patties, cheddar and house sauce", 230, True, "burger_extras"),
            ("تشيكن كرسبي", "Crispy Chicken", "صدور فراخ مقرمشة وكول سلو وصوص", "Crispy chicken breast with coleslaw and sauce", 165, False, None),
        ]),
        ("جانبي", "Sides", [
            ("بطاطس", "Fries", "بطاطس مقلية ذهبية بالملح", "Golden salted fries", 45, False, None),
            ("أونيون رينجز", "Onion Rings", "حلقات بصل مقرمشة وصوص للتغميس", "Crispy onion rings with a dipping sauce", 55, False, None),
        ]),
    ],
    "coffee": [
        ("قهوة", "Coffee", [
            ("قهوة تركي", "Turkish Coffee", "قهوة محوجة بالوش، اختار السكر", "Turkish coffee with foam, sugar your way", 35, True, "coffee_sugar"),
            ("لاتيه", "Latte", "إسبريسو ولبن مبخر", "Espresso with steamed milk", 75, True, None),
            ("سبانش لاتيه مثلج", "Iced Spanish Latte", "إسبريسو ولبن مكثف محلى على تلج", "Espresso and sweetened condensed milk over ice", 95, False, None),
        ]),
        ("حاجة حلوة", "Something Sweet", [
            ("كرواسون", "Croissant", "كرواسون بالزبدة طازة من الفرن", "Fresh butter croissant", 55, False, None),
            ("براونيز", "Brownie", "براونيز شوكولاتة طرية", "Fudgy chocolate brownie", 60, False, None),
        ]),
    ],
    "desserts": [
        ("حلويات شرقي", "Oriental Sweets", [
            ("أم علي", "Om Ali", "بالقشطة والمكسرات، سخنة", "Hot, with cream and nuts", 70, True, None),
            ("بسبوسة بالقشطة", "Basbousa with Cream", "بسبوسة بالقشطة واللوز", "Basbousa with clotted cream and almonds", 55, False, None),
            ("كنافة بالمانجا", "Mango Konafa", "كنافة بالقشطة وفوقها مانجا فريش", "Konafa with cream, topped with fresh mango", 90, True, None),
        ]),
        ("بارد", "Cold", [
            ("أرز باللبن", "Rice Pudding", "أرز باللبن بارد وفوقه مكسرات", "Chilled rice pudding topped with nuts", 35, False, None),
            ("مهلبية", "Muhallabia", "مهلبية بماء الورد والفستق", "Milk pudding with rose water and pistachio", 35, False, None),
        ]),
    ],
    "shawarma": [
        ("شاورما", "Shawarma", [
            ("سندوتش شاورما فراخ", "Chicken Shawarma Sandwich", "بالتومية والمخلل", "With garlic sauce and pickles", 75, True, "shawarma_bread"),
            ("سندوتش شاورما لحمة", "Beef Shawarma Sandwich", "شاورما لحمة بالطحينة والبصل والبقدونس", "Beef shawarma with tahini, onion and parsley", 95, False, "shawarma_bread"),
            ("فتة شاورما", "Shawarma Fatta", "رز وعيش محمص وشاورما فراخ وتومية", "Rice, toasted bread, chicken shawarma and garlic sauce", 150, True, None),
        ]),
        ("جانبي", "Sides", [
            ("بطاطس بالجبنة", "Cheese Fries", "بطاطس مقلية بصوص الجبنة", "Fries with cheese sauce", 50, False, None),
        ]),
    ],
    "hawawshi": [
        ("حواوشي", "Hawawshi", [
            ("حواوشي بلدي", "Baladi Hawawshi", "عيش بلدي ولحمة متبلة", "Baladi bread stuffed with spiced beef", 85, True, "hawawshi_extras"),
            ("حواوشي سجق", "Sausage Hawawshi", "عيش بلدي محشي سجق إسكندراني ومحمص", "Baladi bread stuffed with Alexandrian sausage, baked crisp", 90, False, None),
            ("حواوشي موتزاريلا", "Mozzarella Hawawshi", "حواوشي لحمة متبلة وموتزاريلا سايحة", "Spiced minced beef hawawshi with melted mozzarella", 105, True, None),
        ]),
    ],
    "seafood": [
        ("أسماك", "Fish", [
            ("بلطي مشوي", "Grilled Tilapia", "سمكة متوسطة مع رز صيادية", "Medium fish with sayadeya rice", 160, True, None),
            ("جمبري مقلي ربع كيلو", "Fried Shrimp 250g", "ربع كيلو جمبري مقلي مقرمش بالليمون", "250g crispy fried shrimp with lemon", 290, True, None),
            ("شوربة سي فود", "Seafood Soup", "شوربة جمبري وكاليماري", "Shrimp and calamari soup", 120, False, None),
        ]),
        ("جانبي", "Sides", [
            ("رز صيادية", "Sayadeya Rice", "رز صيادية بالبصل المكرمل", "Sayadeya rice with caramelized onions", 35, False, None),
            ("سلطة طحينة", "Tahini Salad", "سلطة طحينة بالطماطم والخيار", "Tahini salad with tomato and cucumber", 20, False, None),
        ]),
    ],
}

OPTIONS = {  # key -> (group_ar, group_en, min, max, [(ar, en, delta EGP)])
    "koshary_size": ("الحجم", "Size", 1, 1, [("جامبو", "Jumbo", 0), ("سوبر جامبو", "Super Jumbo", 20)]),
    "koshary_extras": ("إضافات", "Extras", 0, 3, [("بصل زيادة", "Extra onions", 5), ("صلصة زيادة", "Extra sauce", 5), ("حمص زيادة", "Extra chickpeas", 5)]),
    "feteer_size": ("الحجم", "Size", 1, 1, [("وسط", "Medium", 0), ("كبير", "Large", 40)]),
    "grill_side": ("الطبق الجانبي", "Side", 1, 1, [("رز", "Rice", 0), ("بطاطس", "Fries", 10), ("عيش", "Bread", 0)]),
    "pizza_size": ("الحجم", "Size", 1, 1, [("وسط", "Medium", 0), ("كبير", "Large", 60)]),
    "burger_extras": ("إضافات", "Extras", 0, 3, [("بيكون", "Beef bacon", 30), ("جبنة زيادة", "Extra cheese", 20), ("هالبينو", "Jalapeño", 10)]),
    "coffee_sugar": ("السكر", "Sugar", 1, 1, [("سادة", "No sugar", 0), ("مظبوط", "Medium", 0), ("زيادة", "Sweet", 0)]),
    "shawarma_bread": ("نوع العيش", "Bread", 1, 1, [("صاج", "Saj", 0), ("فينو", "Fino", 0)]),
    "hawawshi_extras": ("إضافات", "Extras", 0, 2, [("جبنة", "Cheese", 15), ("فلفل حار", "Hot pepper", 0)]),
}

restaurants = [
    # zone, slug, ar, en, cuisine, tags, lat, lng, prep, min EGP
    ("october", "koshary-beit-el-omda", "كشري بيت العمدة", "Beit El Omda Koshary", "koshary", ["koshary", "casseroles"], 29.9745, 30.9440, 15, 70),
    ("october", "feteer-el-rokn", "فطاطري الركن", "El Rokn Feteer", "feteer", ["feteer"], 29.9690, 30.9520, 20, 100),
    ("october", "om-hassan-grills", "مشويات أم حسن", "Om Hassan Grills", "grills", ["grills"], 29.9600, 30.9300, 30, 150),
    ("october", "sabahia-foul", "فول وفلافل الصباحية", "El Sabahia Foul & Falafel", "foul", ["foul", "breakfast"], 29.9810, 30.9610, 10, 50),
    ("sheikh-zayed", "corner-pizza", "بيتزا الكورنر", "Corner Pizza", "pizza", ["pizza", "pasta"], 30.0420, 30.9850, 20, 150),
    ("sheikh-zayed", "zayed-burger-lab", "معمل برجر زايد", "Zayed Burger Lab", "burgers", ["burgers"], 30.0360, 30.9780, 18, 150),
    ("sheikh-zayed", "nile-coffee-house", "قهوة النيل", "Nile Coffee House", "coffee", ["coffee", "desserts"], 30.0500, 30.9920, 8, 60),
    ("sheikh-zayed", "el-hara-sweets", "حلواني الحارة", "El Hara Sweets", "desserts", ["desserts"], 30.0290, 30.9700, 10, 70),
    ("mohandessin", "shawarma-el-sultan", "شاورما السلطان", "El Sultan Shawarma", "shawarma", ["shawarma"], 30.0570, 31.2010, 12, 80),
    ("mohandessin", "gameat-el-dewal-koshary", "كشري جامعة الدول", "Gameat El Dewal Koshary", "koshary", ["koshary"], 30.0550, 31.2060, 12, 60),
    ("mohandessin", "hawawshi-el-ostaz", "حواوشي الأستاذ", "El Ostaz Hawawshi", "hawawshi", ["hawawshi"], 30.0620, 31.1980, 15, 90),
    ("mohandessin", "mohandessin-grill-house", "مشويات المهندسين", "Mohandessin Grill House", "grills", ["grills"], 30.0500, 31.2100, 30, 180),
    ("dokki", "dokki-seafood", "أسماك الدقي", "Dokki Seafood", "seafood", ["seafood"], 30.0380, 31.2120, 30, 160),
    ("dokki", "tahrir-street-feteer", "فطير شارع التحرير", "Tahrir Street Feteer", "feteer", ["feteer"], 30.0360, 31.2060, 20, 100),
    ("dokki", "dokki-pizza-oven", "فرن بيتزا الدقي", "Dokki Pizza Oven", "pizza", ["pizza"], 30.0410, 31.2180, 20, 150),
    ("dokki", "umm-ali-house", "بيت أم علي", "Umm Ali House", "desserts", ["desserts"], 30.0330, 31.2150, 10, 70),
    ("imbaba", "imbaba-koshary-corner", "كشري ناصية إمبابة", "Imbaba Corner Koshary", "koshary", ["koshary"], 30.0790, 31.2080, 10, 50),
    ("imbaba", "kit-kat-foul", "فول الكيت كات", "Kit Kat Foul", "foul", ["foul", "breakfast"], 30.0740, 31.2150, 10, 40),
    ("imbaba", "el-wehda-shawarma", "شاورما الوحدة", "El Wehda Shawarma", "shawarma", ["shawarma"], 30.0850, 31.2040, 12, 70),
    ("imbaba", "bahr-coffee", "قهوة البحر", "El Bahr Coffee", "coffee", ["coffee"], 30.0880, 31.2190, 8, 50),
]

def point(lng, lat):
    return f"extensions.st_setsrid(extensions.st_makepoint({lng}, {lat}), 4326)::extensions.geography"

def polygon(b):
    x1, y1, x2, y2 = b
    return f"extensions.st_geogfromtext('SRID=4326;POLYGON(({x1} {y1},{x2} {y1},{x2} {y2},{x1} {y2},{x1} {y1}))')"

out = []
w = out.append
w("-- Sekka seed data (generated by scripts/gen_seed.py — edit the script, not this file)")
w(f"-- Demo password for every account: {PASSWORD}")
w("")

# ---------- users ----------
users = [("admin", "admin@sekka.demo", "مدير سكة", "admin")]
users.append(("customer", "customer@sekka.demo", "أحمد", "customer"))
users.append(("customer2", "customer2@sekka.demo", "منى", "customer"))
users.append(("partner", "partner@sekka.demo", "عم سيد", "partner"))
users.append(("partner-seed", "partners@sekka.demo", "مطاعم سكة", "partner"))
courier_names = ["محمود", "كريم", "مصطفى", "إسلام", "عمرو", "حسن", "يوسف", "طارق", "شريف", "وليد", "مينا", "أيمن"]
for i, n in enumerate(courier_names, 1):
    users.append((f"courier{i:02d}", f"courier{i:02d}@sekka.demo", n, "courier"))

w("-- ---------- demo users ----------")
for key, email, name, role in users:
    i = uid("user", key)
    w(f"""insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
values ('00000000-0000-0000-0000-000000000000', '{i}', 'authenticated', 'authenticated', {q(email)},
  extensions.crypt({q(PASSWORD)}, extensions.gen_salt('bf')), now(),
  '{{"provider":"email","providers":["email"]}}', jsonb_build_object('full_name', {q(name)}), now(), now(), '', '', '', '');""")
    w(f"""insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values ('{uid("identity", key)}', '{i}', '{i}', jsonb_build_object('sub', '{i}', 'email', {q(email)}, 'email_verified', true), 'email', now(), now(), now());""")
    if role != "customer":
        w(f"update public.profiles set role = '{role}' where id = '{i}';")
w("")

# ---------- zones ----------
w("-- ---------- zones ----------")
for slug, ar, en, box, base, per_km in zones:
    w(f"insert into public.zones (id, slug, name_ar, name_en, area, base_delivery_fee, per_km_fee) values "
      f"('{uid('zone', slug)}', {q(slug)}, {q(ar)}, {q(en)}, {polygon(box)}, {base*100}, {per_km*100});")
w("")

# ---------- restaurants ----------
w("-- ---------- restaurants, hours, menus ----------")
for idx, (zone, slug, ar, en, cuisine, tags, lat, lng, prep, min_egp) in enumerate(restaurants):
    rid = uid("restaurant", slug)
    owner = uid("user", "partner" if idx == 0 else "partner-seed")
    tag_sql = "array[" + ",".join(q(t) for t in tags) + "]::text[]"
    rating = [4.8, 4.6, 4.7, 4.5, 4.5, 4.7, 4.6, 4.4, 4.6, 4.5, 4.7, 4.3, 4.6, 4.4, 4.5, 4.8, 4.4, 4.6, 4.5, 4.3][idx]
    count = 300 + idx * 97
    dishes = [i for _, _, its in M[cuisine] for i in its]
    same_cuisine = [r for r in restaurants if r[4] == cuisine]
    cover = dish_photo(dishes[same_cuisine.index(restaurants[idx]) % len(dishes)][1])
    w(f"insert into public.restaurants (id, owner_id, slug, name_ar, name_en, cuisine_tags, location, zone_id, avg_prep_minutes, min_order, rating_avg, rating_count, cover_path, status) values "
      f"('{rid}', '{owner}', {q(slug)}, {q(ar)}, {q(en)}, {tag_sql}, {point(lng, lat)}, '{uid('zone', zone)}', {prep}, {min_egp*100}, {rating}, {count}, {q(cover)}, 'approved');")
    # The demo restaurant (the automatic demo and the E2E suite order from it) is open 24/7:
    # opens_at = closes_at means "all day" in restaurant_open_now.
    opens, closes = ("00:00", "00:00") if slug == "koshary-beit-el-omda" else ("11:00", "02:00")
    for d in range(7):
        w(f"insert into public.opening_hours (restaurant_id, weekday, opens_at, closes_at) values ('{rid}', {d}, '{opens}', '{closes}');")
    for ci, (cat_ar, cat_en, items) in enumerate(M[cuisine]):
        cid = uid("category", slug, ci)
        w(f"insert into public.menu_categories (id, restaurant_id, name_ar, name_en, sort) values ('{cid}', '{rid}', {q(cat_ar)}, {q(cat_en)}, {ci});")
        for ii, (iar, ien, dar, den, price, popular, okey) in enumerate(items):
            iid = uid("item", slug, ci, ii)
            w(f"insert into public.menu_items (id, category_id, restaurant_id, name_ar, name_en, description_ar, description_en, price, is_popular, image_path, sort) values "
              f"('{iid}', '{cid}', '{rid}', {q(iar)}, {q(ien)}, {q(dar)}, {q(den)}, {price*100}, {str(popular).lower()}, {q(dish_photo(ien))}, {ii});")
            if okey:
                gar, gen, mn, mx, opts = OPTIONS[okey]
                gid = uid("group", slug, ci, ii, okey)
                w(f"insert into public.option_groups (id, item_id, name_ar, name_en, min_select, max_select) values ('{gid}', '{iid}', {q(gar)}, {q(gen)}, {mn}, {mx});")
                for oi, (oar, oen, delta) in enumerate(opts):
                    w(f"insert into public.options (id, group_id, name_ar, name_en, price_delta) values ('{uid('option', gid, oi)}', '{gid}', {q(oar)}, {q(oen)}, {delta*100});")
w("")

# one pending restaurant (must stay invisible to guests; used by RLS tests)
w("-- pending restaurant: not visible publicly")
w(f"insert into public.restaurants (id, owner_id, slug, name_ar, name_en, location, zone_id, status) values "
  f"('{uid('restaurant', 'pending-place')}', '{uid('user', 'partner-seed')}', 'pending-place', 'مطعم تحت المراجعة', 'Pending Place', {point(30.95, 29.97)}, '{uid('zone', 'october')}', 'pending');")
w("")

# ---------- couriers ----------
w("-- ---------- couriers (offline until the simulator or a person goes online) ----------")
starts = [(z[3][0] + (z[3][2]-z[3][0])*0.5, z[3][1] + (z[3][3]-z[3][1])*0.5) for z in zones]
for i in range(1, 13):
    lng, lat = starts[(i - 1) % len(starts)]
    vehicle = "bicycle" if i % 6 == 0 else "motorbike"
    # Seeded couriers are already approved (new ones start as pending, see migration 000016).
    w(f"insert into public.couriers (id, user_id, vehicle, plate, last_location, status) values "
      f"('{uid('courier', i)}', '{uid('user', f'courier{i:02d}')}', '{vehicle}', {q(f'س ك ة {100+i}')}, {point(round(lng + i*0.001, 5), round(lat + i*0.001, 5))}, 'approved');")
w("")

# ---------- promos ----------
w("-- ---------- promo codes ----------")
w("insert into public.promo_codes (code, kind, value, per_user_limit, min_subtotal) values ('SEKKA3', 'free_delivery', 0, 3, 0);")
w("insert into public.promo_codes (code, kind, value, per_user_limit, min_subtotal) values ('WELCOME20', 'percent', 20, 1, 10000);")


# ---------- saved addresses ----------
w("")
w("-- ---------- saved addresses ----------")
addresses = [
    # key, user, label, lng, lat, building, floor, apt, landmark, default
    ("c1-home", "customer", "البيت", 30.9460, 29.9730, "عمارة ١٢، الحي السابع", "٣", "٨", "جنب مسجد الحصري", True),
    ("c1-work", "customer", "الشغل", 31.2030, 30.0560, "١٤ شارع جامعة الدول", "٥", "٥٠٢", "فوق بنك مصر", False),
    ("c2-home", "customer2", "البيت", 31.2100, 30.0800, "٧ شارع الوحدة", "٢", "٤", "قدام صيدلية النور", True),
]
ADDR = {}
for key, user, label, lng, lat, bld, flr, apt, lm, default in addresses:
    ADDR[key] = dict(label=label, building=bld, floor=flr, apartment=apt, landmark=lm, lng=lng, lat=lat)
    w(f"insert into public.addresses (id, user_id, label, location, building, floor, apartment, landmark, is_default) values "
      f"('{uid('address', key)}', '{uid('user', user)}', {q(label)}, {point(lng, lat)}, {q(bld)}, {q(flr)}, {q(apt)}, {q(lm)}, {str(default).lower()});")

# ---------- past orders (history for the demo customers; all finished, so nothing is "live") ----------
import json as _json
w("")
w("-- ---------- past orders, events, payments and ratings ----------")
by_slug = {r[1]: r for r in restaurants}
history = [
    # key, customer, address, restaurant, days_ago, [(cat_i, item_i, qty)], method, courier, stars (restaurant, courier), comment, cancelled_reason
    ("h1", "customer", "c1-home", "koshary-beit-el-omda", 2, [(0, 0, 2), (2, 1, 1)], "cash", 1, (5, 5), "الكشري سخن والبصل مقرمش زي ما بحب", None),
    ("h2", "customer", "c1-home", "om-hassan-grills", 5, [(0, 0, 1), (1, 0, 1)], "card", 2, (4, 5), None, None),
    ("h3", "customer", "c1-work", "shawarma-el-sultan", 7, [(0, 0, 2), (0, 1, 1), (1, 0, 1)], "wallet", 3, (5, 4), "الشاورما حلوة جدًا", None),
    ("h4", "customer", "c1-home", "corner-pizza", 12, [(0, 0, 1), (0, 1, 1)], "card", 4, (4, 4), None, None),
    ("h5", "customer", "c1-home", "el-hara-sweets", 15, [(0, 0, 2)], "cash", 5, (5, 5), "أم علي تحفة", None),
    ("h6", "customer", "c1-home", "feteer-el-rokn", 20, [(0, 0, 1)], "cash", None, None, None, "المطعم كان زحمة"),
    ("h7", "customer2", "c2-home", "imbaba-koshary-corner", 3, [(0, 0, 3)], "cash", 6, (5, 5), None, None),
    ("h8", "customer2", "c2-home", "kit-kat-foul", 9, [(0, 0, 2), (1, 0, 4)], "cash", 7, (4, 5), "الطعمية مقرمشة", None),
]
for n, (key, cust, addr_key, rslug, days, lines, method, courier_i, stars, comment, cancel) in enumerate(history):
    r = by_slug[rslug]
    rid, cuisine, prep = uid("restaurant", rslug), r[4], r[8]
    zone = next(z for z in zones if z[0] == r[0])
    oid = uid("order", key)
    a = ADDR[addr_key]
    snap = {k: a[k] for k in ("label", "building", "floor", "apartment", "landmark")}
    subtotal, items_sql = 0, []
    for li, (ci, ii, qty) in enumerate(lines):
        it = M[cuisine][ci][2][ii]
        price = it[4] * 100
        subtotal += price * qty
        # Both names, like place_order does (migration 000013), so receipts read in either language.
        names = _json.dumps({"ar": it[0], "en": it[1]}, ensure_ascii=False)
        items_sql.append(f"insert into public.order_items (id, order_id, menu_item_id, name_snapshot, names_snapshot, unit_price_snapshot, quantity, line_total) values "
                         f"('{uid('order-item', key, li)}', '{oid}', '{uid('item', rslug, ci, ii)}', {q(it[0])}, {q(names)}::jsonb, {price}, {qty}, {price * qty});")
    fee = (zone[4] + zone[5] * 2) * 100
    total = subtotal + fee
    code = f"{(n * 7919 + 1234) % 10000:04d}"
    t0 = f"now() - interval '{days} days 3 hours'"
    t = lambda m: f"({t0} + interval '{m} minutes')"
    if cancel:
        w(f"insert into public.orders (id, customer_id, restaurant_id, status, address_snapshot, dropoff, subtotal, delivery_fee, total, payment_method, payment_status, delivery_code, placed_at, cancelled_at, cancel_reason, created_at) values "
          f"('{oid}', '{uid('user', cust)}', '{rid}', 'cancelled', {q(_json.dumps(snap, ensure_ascii=False))}::jsonb, {point(a['lng'], a['lat'])}, {subtotal}, {fee}, {total}, '{method}', 'pending', '{code}', {t(0)}, {t(3)}, {q(cancel)}, {t(0)});")
        events = [(None, "placed", cust, "customer", 0), ("placed", "cancelled", "partner-seed", "partner", 3)]
    else:
        cid = uid("courier", courier_i)
        w(f"insert into public.orders (id, customer_id, restaurant_id, courier_id, status, address_snapshot, dropoff, subtotal, delivery_fee, total, payment_method, payment_status, delivery_code, prep_minutes, placed_at, accepted_at, ready_at, picked_up_at, delivered_at, created_at) values "
          f"('{oid}', '{uid('user', cust)}', '{rid}', '{cid}', 'delivered', {q(_json.dumps(snap, ensure_ascii=False))}::jsonb, {point(a['lng'], a['lat'])}, {subtotal}, {fee}, {total}, '{method}', 'paid', '{code}', {prep}, "
          f"{t(0)}, {t(1)}, {t(1 + prep)}, {t(4 + prep)}, {t(22 + prep)}, {t(0)});")
        owner_key = "partner" if rslug == "koshary-beit-el-omda" else "partner-seed"
        courier_user = f"courier{courier_i:02d}"
        events = [(None, "placed", cust, "customer", 0), ("placed", "accepted", owner_key, "partner", 1),
                  ("accepted", "preparing", owner_key, "partner", 2), ("preparing", "ready", owner_key, "partner", 1 + prep),
                  ("ready", "picked_up", courier_user, "courier", 4 + prep), ("picked_up", "delivered", courier_user, "courier", 22 + prep)]
    for line in items_sql:
        w(line)
    for frm, to, actor, role, m in events:
        w(f"insert into public.order_events (order_id, from_status, to_status, actor_id, actor_role, created_at) values "
          f"('{oid}', {q(frm)}, '{to}', '{uid('user', actor)}', '{role}', {t(m)});")
    if not cancel and method != "cash":
        w(f"insert into public.payments (order_id, provider_ref, amount, status, created_at) values ('{oid}', 'demo-{key}', {total}, 'paid', {t(0)});")
    if stars:
        w(f"insert into public.ratings (order_id, restaurant_stars, courier_stars, comment, created_at) values ('{oid}', {stars[0]}, {stars[1]}, {q(comment)}, {t(40 + prep)});")


# ---------- static sample catalog for the UI (works without a database) ----------
CUISINES = {
    "koshary": ("كشري", "Koshary"), "feteer": ("فطير", "Feteer"), "grills": ("مشويات", "Grills"),
    "foul": ("فول وطعمية", "Foul & Falafel"), "pizza": ("بيتزا", "Pizza"), "burgers": ("برجر", "Burgers"),
    "coffee": ("قهوة", "Coffee"), "desserts": ("حلويات", "Desserts"), "shawarma": ("شاورما", "Shawarma"),
    "hawawshi": ("حواوشي", "Hawawshi"), "seafood": ("أسماك", "Seafood"),
}
catalog = {"cuisines": [], "restaurants": []}
for key, (car, cen) in CUISINES.items():
    first = M[key][0][2][0]
    catalog["cuisines"].append({"slug": key, "name": {"ar": car, "en": cen}, "image": dish_photo(first[1])})
for idx, (zone, slug, ar, en, cuisine, tags, lat, lng, prep, min_egp) in enumerate(restaurants):
    z = next(zz for zz in zones if zz[0] == zone)
    dishes = [i for _, _, its in M[cuisine] for i in its]
    same = [r for r in restaurants if r[4] == cuisine]
    cover_dish = dishes[same.index(restaurants[idx]) % len(dishes)]
    rating = [4.8, 4.6, 4.7, 4.5, 4.5, 4.7, 4.6, 4.4, 4.6, 4.5, 4.7, 4.3, 4.6, 4.4, 4.5, 4.8, 4.4, 4.6, 4.5, 4.3][idx]
    catalog["restaurants"].append({
        "slug": slug, "name": {"ar": ar, "en": en}, "cuisine": cuisine,
        "zone": {"slug": zone, "ar": z[1], "en": z[2]},
        "cover": dish_photo(cover_dish[1]), "rating": rating, "ratingCount": 300 + idx * 97,
        "prepMinutes": prep, "minOrder": min_egp * 100, "deliveryFee": (z[4] + z[5] * 2) * 100,
        "popular": [{"name": {"ar": d[0], "en": d[1]}, "price": d[4] * 100, "image": dish_photo(d[1])} for d in dishes if d[5]][:3],
        "id": uid("restaurant", slug),
        "tags": tags,
        "hours": {"opens": "11:00", "closes": "02:00"},
        "menu": [
            {
                "id": uid("category", slug, ci),
                "name": {"ar": cat_ar, "en": cat_en},
                "items": [
                    {
                        "id": uid("item", slug, ci, ii),
                        "name": {"ar": iar, "en": ien},
                        "description": {"ar": dar or "", "en": den or ""},
                        "price": price * 100,
                        "popular": popular,
                        "image": dish_photo(ien),
                        "optionGroups": [] if not okey else [{
                            "id": uid("group", slug, ci, ii, okey),
                            "name": {"ar": OPTIONS[okey][0], "en": OPTIONS[okey][1]},
                            "min": OPTIONS[okey][2],
                            "max": OPTIONS[okey][3],
                            "options": [
                                {"id": uid("option", uid("group", slug, ci, ii, okey), oi), "name": {"ar": oar, "en": oen}, "priceDelta": delta * 100}
                                for oi, (oar, oen, delta) in enumerate(OPTIONS[okey][4])
                            ],
                        }],
                    }
                    for ii, (iar, ien, dar, den, price, popular, okey) in enumerate(items)
                ],
            }
            for ci, (cat_ar, cat_en, items) in enumerate(M[cuisine])
        ],
    })
if len(sys.argv) > 1:
    import json as _j
    with open(sys.argv[1], "w", encoding="utf-8") as fh:
        _j.dump(catalog, fh, ensure_ascii=False, indent=1)
        fh.write("\n")

sys.stdout.write("\n".join(out) + "\n")
