"""Future sports variety: explicit taxonomy, stable identities, at most two teams."""
import copy
import re
from functools import lru_cache
from datetime import date,timedelta

ALIASES={
 'nfl':['cardinals','falcons','ravens','bills','panthers','bears','bengals','browns','cowboys','broncos','lions','packers','texans','colts','jaguars','chiefs','chargers','rams','raiders','dolphins','vikings','patriots','saints','giants','jets','eagles','steelers','seahawks','49ers','buccaneers','titans','commanders','redskins'],
 'mlb':['diamondbacks','athletics','braves','orioles','red sox','cubs','white sox','reds','guardians','indians','rockies','tigers','astros','royals','angels','dodgers','marlins','brewers','twins','mets','yankees','yankee','phillies','pirates','padres','giants','mariners','cardinals','rays','rangers','blue jays','nationals','boston finally wins']}


def classify(game,title,payload_title=None):
    title=str(title);combined=title+' '+str(payload_title or'');lower=combined.lower()
    names=[n for n in ALIASES[game]if re.search(r'\b'+re.escape(n)+r'\b',lower)]
    if names:
        family='franchise-era'if re.search(r'20\d{2}\s*[–—-]\s*20\d{2}',combined)else'franchise-special'if'dynast'in lower else'franchise-season'
    elif 'draft'in lower:family='draft'
    elif 'hall of fame'in lower or'hall of fam'in lower:family='hall-of-fame'
    elif re.search(r'\bseason\b|\b(?:19|20)\d{2}\b',lower):family='season'
    elif any(x in lower for x in ['career','closer','reliever','manager','quarterback','tight end','receiver','running back','brady','manning','coach']):family='career-and-position'
    else:family='records-and-other'
    return {'title':title,'payloadTheme':payload_title or title,'teamCentric':bool(names),'family':family,'franchiseWords':names}


def max_team_streak(rows,index):
    run=maximum=0
    for r in rows:
        run=run+1 if index[r.get('id',r.get('edition'))]['teamCentric']else 0
        maximum=max(maximum,run)
    return maximum


def rebalance(game,calendar,titles,locks,effective='2026-12-21',maximum=2):
    result=copy.deepcopy(calendar)
    past=[r for r in result['releases']if r['date']<effective]
    future=[r for r in result['releases']if r['date']>=effective]
    byid={r['id']:r for r in future};index={i:classify(game,titles[i]['title'],titles[i]['payloadTheme'])if isinstance(titles[i],dict)else classify(game,titles[i])for i in byid}
    fixed={int((date.fromisoformat(day)-date.fromisoformat(effective)).days):byid[ident]for day,ident in locks.items()}
    assert all(0<=i<len(future)for i in fixed),'Sports lock falls outside future runway'
    locked={r['id']for r in fixed.values()}
    teams=[r for r in future if r['id']not in locked and index[r['id']]['teamCentric']]
    others=[r for r in future if r['id']not in locked and not index[r['id']]['teamCentric']]
    @lru_cache(None)
    def possible(pos,t,n,run):
        if pos==len(future):return t==n==0
        if pos in fixed:
            next_run=run+1 if index[fixed[pos]['id']]['teamCentric']else 0
            return next_run<=maximum and possible(pos+1,t,n,next_run)
        return (t>0 and run<maximum and possible(pos+1,t-1,n,run+1))or(n>0 and possible(pos+1,t,n-1,0))
    assert possible(0,len(teams),len(others),0),'No sports sequence satisfies the team limit and locks'
    built=[];run=0;last_broad=[]
    for pos in range(len(future)):
        if pos in fixed:row=copy.deepcopy(fixed[pos])
        else:
            prefer_team=not run
            if pos==0:prefer_team=index[future[0]['id']]['teamCentric']
            row=None
            for is_team in [prefer_team,not prefer_team]:
                pool=teams if is_team else others
                if not pool or is_team and run>=maximum:continue
                if not possible(pos+1,len(teams)-int(is_team),len(others)-int(not is_team),run+1 if is_team else 0):continue
                chosen=0
                if not is_team:
                    # Mix seasons, drafts, HOF, careers/positions and other records
                    # without inventing missing editions or randomizing the queue.
                    chosen=next((i for i,r in enumerate(pool)if index[r['id']]['family']not in last_broad[-2:]),next((i for i,r in enumerate(pool)if index[r['id']]['family']not in last_broad[-1:]),0))
                row=copy.deepcopy(pool.pop(chosen));break
            assert row,'Sports planner exhausted a feasible choice'
        row['date']=str(date.fromisoformat(effective)+timedelta(days=pos))
        for field in ['number','queuePosition']:
            if field in row:row[field]=len(past)+pos+1
        run=run+1 if index[row['id']]['teamCentric']else 0
        if not index[row['id']]['teamCentric']:last_broad.append(index[row['id']]['family'])
        built.append(row)
    result['releases']=past+built
    assert {r['id']for r in future}=={r['id']for r in built}
    assert max_team_streak(built,index)<=maximum
    return result,{'maximumAllowedTeamStreak':maximum,'actualMaximumTeamStreak':max_team_streak(built,index),'basis':'Title and named-franchise spotlight, including eras, franchise seasons and dynasty specials. Player/career/HOF/draft/leaguewide themes remain broader. The exact per-edition mapping is saved here.','taxonomy':index,'locks':locks,'firstTen':[{'date':r['date'],'id':r['id'],**index[r['id']]}for r in built[:10]]}
