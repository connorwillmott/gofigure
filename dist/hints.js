// Clues run from broad to specific within each round.
const hints = {
  "playtest": [
    ["Think demographics.", "The size of a country matters.", "One resident contributes one unit.", "A newborn adds one.", "Count everyone living there."],
    ["Think international competition.", "The small numbers span many decades.", "Uruguay won the first one in 1930.", "Brazil has won it five times.", "Count trophies in men's international soccer."],
    ["Think political geography.", "Countries can gain one through overseas territory.", "Brazil and France count each other.", "Count distinct neighbors.", "The boundary must be on land."],
    ["Think daily habits.", "The figures are per person.", "Growing the crop and enjoying the drink lead to different lists.", "Think about a morning routine.", "The units are cups brewed from beans."],
    ["Think travel and dining.", "These are counts of establishments.", "The distinction comes in three levels.", "Inspectors award stars.", "Only venues with the full three count."]
  ],
  "RF-001": [
    ["Think demographics.", "This is a headcount.", "A census helps measure it.", "Each inhabitant counts once.", "The unit is people."],
    ["Think tropical agriculture.", "The product is traded before roasting.", "Arabica is one variety.", "Brazil grows much of it.", "Count the green beans before they reach a caf\u00e9."],
    ["Think demographics.", "The units are years.", "This estimate starts at birth.", "Longer lives push this number up.", "Estimate how long a newborn can expect to live."],
    ["Think international trade.", "Coastal infrastructure matters.", "A twenty-foot box is the standard unit.", "Ships move the boxes.", "Count containers handled at ports."],
    ["Think money crossing borders.", "Households receive it.", "A worker abroad might send it home.", "Migrants often send these payments.", "Count money received from people abroad."]
  ],
  "RF-002": [
    ["Think physical geography.", "The figures measure an area.", "Inland water is excluded.", "The unit is square kilometers.", "Count dry territory within the borders."],
    ["Think tropical agriculture.", "The crop grows in pods.", "Its beans are fermented before processing.", "The seeds are ground into a paste.", "Chocolate starts with this harvest."],
    ["Think economics.", "Small wealthy countries can lead.", "Annual economic output is divided by population.", "Start with GDP.", "Find the dollar amount per resident."],
    ["Think food production.", "Water is the growing environment.", "The animals are raised under managed conditions.", "Ponds and offshore pens both qualify.", "Count farmed seafood by weight."],
    ["Think inventions.", "These count filings by residents.", "The applicant seeks exclusive rights.", "Think intellectual property.", "Count applications for patents filed by locals."]
  ],
  "RF-003": [
    ["Think economics.", "The figures are annual totals in dollars.", "They measure production inside a country.", "Household spending is one component.", "The abbreviation has three letters."],
    ["Think fruit.", "The crop grows in bunches.", "The Cavendish is a familiar variety.", "India grows the most.", "Think of a fruit you peel from a bunch."],
    ["Think land cover.", "This is total area.", "Boreal and tropical regions can both rank highly.", "The unit is square kilometers.", "Count the area covered by forests."],
    ["Think transportation.", "The counts follow carriers registered in each country.", "People are counted each time they fly.", "One traveler can count twice on a return trip.", "Add up passengers carried by national airlines."],
    ["Think agricultural productivity.", "Land is the denominator.", "The numerator is harvested grain.", "The unit is kilograms per hectare.", "Ask how much cereal a field produces for its size."]
  ],
  "RF-004": [
    ["Think settlement patterns.", "Tiny states can rank highly.", "Land area is the denominator.", "Two places can have equal populations and very different scores.", "Count residents per square kilometer."],
    ["Think staple crops.", "Much of it grows in flooded fields.", "The harvest is measured before milling.", "Some varieties are called jasmine or basmati.", "Count tonnes of rice harvested."],
    ["Think family size.", "This is an average across a lifetime.", "The denominator is women, rather than the whole population.", "Think of the number of children in a family.", "Estimate births per woman over her lifetime."],
    ["Think international trade.", "The flow is outward.", "Both manufactured products and services count.", "Imports go in the opposite direction.", "Count sales of goods and services abroad."],
    ["Think natural resources.", "These volumes are replenished.", "Water originating beyond the border is excluded.", "Rain feeds rivers and replenishes groundwater.", "Count renewable freshwater generated inside a country."]
  ],
  "RF-005": [
    ["Think settlement patterns.", "These are headcounts.", "Rural residents are excluded.", "A move from a village to a city can raise it.", "Count people living in urban areas."],
    ["Think grains.", "The crop grows in temperate regions.", "Much of it is milled for bread.", "Durum is one variety.", "Count the grain used for pasta and bread."],
    ["Think demographics.", "The values are population percentages.", "The age cutoff is a common retirement milestone.", "An aging population pushes it up.", "Count the percentage aged 65 or older."],
    ["Think food production.", "Coasts and inland waters both count.", "These animals are caught in the wild.", "Trawlers contribute to this number.", "Measure the wild catch by weight."],
    ["Think national finances.", "A central bank typically manages these assets.", "Gold and foreign currency both count.", "The values are in dollars.", "Count official reserve assets including gold."]
  ],
  "RF-006": [
    ["Think agriculture.", "This grain is widely used for livestock feed.", "Its kernels grow on ears.", "It is also called corn.", "Count the annual corn harvest."],
    ["Think land use.", "This is an area rather than a harvest.", "Pastures count alongside cropland.", "Grazing cattle use some of it.", "Count the total land used for agriculture."],
    ["Think communication.", "One person can account for several units.", "Each active cellular plan can count.", "People may carry both work and personal phones.", "Count subscriptions to mobile networks."],
    ["Think international trade.", "Only certain manufactured goods qualify.", "Aerospace and advanced electronics are examples.", "Think of goods sold abroad.", "Count the value of high-tech exports."],
    ["Think age structure.", "Two age groups are compared.", "Working-age people form the denominator.", "The older group starts at age 65.", "Count older residents for every 100 people aged 15\u201364."]
  ],
  "RF-007": [
    ["Think staple crops.", "The harvested part grows underground.", "A russet is one variety.", "These tubers can be baked or mashed.", "Count tonnes of potatoes harvested."],
    ["Think agriculture.", "The harvest consists of stalks.", "Mills crush them to extract sweet juice.", "Brazil grows the most.", "Count the cane used to make sugar."],
    ["Think transportation.", "The count follows registered carriers.", "Each takeoff adds one.", "Each flight adds one regardless of passenger count.", "Count departures by registered airlines."],
    ["Think demographics.", "The figure is annual, per thousand residents.", "It counts new arrivals by birth.", "Birth certificates record the events.", "Count annual births per 1,000 people."],
    ["Think farming infrastructure.", "The values are percentages of agricultural land.", "Rain alone does not qualify a field.", "Canals and sprinklers can supply it.", "Measure the share of farmland equipped for irrigation."]
  ]
};
