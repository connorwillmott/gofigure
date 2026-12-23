-- Ship the v2 renderer first. One insert advances the catalog once and expires old quotes.
do $release$
begin
 if (select catalog_version from gf_private.avatar_store_settings where id for update) is distinct from 1
    or (select count(*) from gf_private.avatar_catalog) <> 62 then
  raise exception 'Unexpected avatar catalog baseline';
 end if;
 insert into gf_private.avatar_catalog(id,title,tier) values
 ('sir-cracks-a-lot','Sir Cracks-a-Lot','Rare'),
 ('the-glow-knight','The Glow Knight','Legendary'),
 ('naptime-menace','Naptime Menace','Rare'),
 ('slug-life','Slug Life','Common'),
 ('the-can-do-crew','The Can Do Crew','Uncommon'),
 ('snow-big-deal','Snow Big Deal','Common'),
 ('the-flexecutive','The Flexecutive','Uncommon'),
 ('the-driving-crooner','The Driving Crooner','Legendary'),
 ('fully-loaded-nacho','Fully Loaded Nacho','Legendary'),
 ('frank-on-wheels','Frank on Wheels','Rare');
 if (select catalog_version from gf_private.avatar_store_settings where id) is distinct from 2 then
  raise exception 'Avatar catalog version did not advance to 2';
 end if;
end
$release$;
