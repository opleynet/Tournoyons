import json, http.server
from urllib.parse import urlparse, parse_qs
GEO={'regions':[{'code':'84','name':'Auvergne-Rhône-Alpes','departments':[{'code':'38','name':'Isère'},{'code':'69','name':'Rhône'}]},{'code':'93','name':'Provence-Alpes-Côte d’Azur','departments':[{'code':'13','name':'Bouches-du-Rhône'}]}]}
SEEN=[]
EV=[{"id":"11111111-1111-1111-1111-111111111111","name":"Open de Paris","sport":"chess","description":"Neuf rondes.","start_date":"2027-03-17","end_date":"2027-03-21","country":"FR","city":"Paris","cadence":"classic","website_url":"https://exemple.fr/open"},
{"id":"22222222-2222-2222-2222-222222222222","name":"<img src=x onerror=alert(1)>","sport":"chess","description":None,"start_date":"2027-04-02","end_date":"2027-04-02","country":"BE","city":"Liège","cadence":"blitz","website_url":"javascript:alert(1)"}]
ME={'id':'u1','username':'user_0a1b2c3d4e5f','display_name':'Alice','city':'Lyon (69)','avatar_url':None,'theme':None,'first_name':'Marie','last_name':'Dupont','fide_id':'4123456','ffe_licence':None,'chessbar_username':None,'phone':'06 12 34 56 78','contact_email':'marie@exemple.fr','show_federation':True,'show_chessbar':True,'federation_data':None,'role':'admin','status':'active','created_at':'2026-01-01T00:00:00Z'}
DELETED=[]
EID='11111111-1111-1111-1111-111111111111'
def L(i,kind,city,**o):
    d={'id':i,'event_id':EID,'user_id':'u2','author_name':'Bob','kind':kind,'mode':'offer','city':city,'date_from':'2027-03-16','date_to':None,'depart_time':'07:30','seats':3,'price_cents':1500,'description':'Départ gare','status':'active','created_at':'2027-03-01T10:00:00Z'}
    d.update(o); return d
LST=[L('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','carpool','Paris (75)',stops=['Dijon (21)'],km_cost_cents=15,legs_km=[310,190],car_model='Renault Zoé',car_type='electric',smoking_allowed=False),L('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3','carpool','Lille (59)',stops=['Dijon (21)'],km_cost_cents=15,legs_km=[600,190],user_id='u1',author_name='Alice'),L('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2','carpool','Marseille',mode='request',price_cents=None),
 L('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1','housing','Paris 11e',date_from='2027-03-16',date_to='2027-03-21',depart_time=None,seats=2,price_cents=0,user_id='u1',author_name='Alice',status='closed')]
P=['https://img.test/a.png','https://img.test/b.png','https://img.test/c.png']
LST+=[L('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2','housing','Lyon 3e',date_from='2027-03-16',date_to='2027-03-21',depart_time=None,seats=4,price_cents=2000,bedrooms=2,beds=3,area_m2=45,photos=P,district='Part-Dieu',description='Appartement calme à 10 minutes de la salle.'),
 L('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3','housing','Villeurbanne',date_from='2027-03-16',date_to='2027-03-21',depart_time=None,seats=2,price_cents=None,bedrooms=0,beds=1,area_m2=22,photos=[],user_id='u1',author_name='Alice')]
MEM={'u1':{'name':'Alice','avatar_url':None},'u2':{'name':'Bob Durand','avatar_url':None},'u3':{'name':'Carole Petit','avatar_url':None}}
def detail(m,i):
    l=m[0]; route=[l['city']]+l.get('stops',[])+['Lyon (69)']
    if i.endswith('a1'):
        return {'route':route,'fares':{'rate_cents':15,'legs_km':[310,190],'full_car':[1880,710],'passengers':{'u3':1430}},'passengers':[{'request_id':'q9','user_id':'u3','name':'Carole Petit','city':'Dijon (21)','boarding_index':1}],'requests':[],'members':MEM}
    if i.endswith('a3'):
        return {'route':route,'fares':{'rate_cents':15,'legs_km':[600,190],'full_car':[3160,760],'passengers':{}},'passengers':[],'requests':[{'id':'q1','listing_id':i,'user_id':'u3','author_name':'Carole Petit','city':'Mâcon (71)','after_index':1,'message':'Je peux partager le péage.','status':'pending','created_at':'2027-03-02T09:00:00Z'}],'members':MEM}
    if i.endswith('b2'):
        return {'route':[],'fares':None,'passengers':[],'requests':[],'members':MEM,'stay':{'address':None,'guests':[{'request_id':'s1','user_id':'u3','name':'Carole Petit','arrive':'2027-03-17','depart':'2027-03-19','guests':2,'nights':2,'total_cents':8000}],'requests':[],'full':False}}
    if i.endswith('b3'):
        return {'route':[],'fares':None,'passengers':[],'requests':[],'members':MEM,'stay':{'address':'12 rue de la République, 69002 Lyon','guests':[],'requests':[{'id':'s2','listing_id':i,'user_id':'u3','author_name':'Carole Petit','arrive':'2027-03-17','depart':'2027-03-20','guests':1,'message':'Je viens pour le tournoi.','status':'pending','created_at':'2027-03-02T09:00:00Z'}],'full':False}}
    return {'route':[],'fares':None,'passengers':[],'requests':[],'members':{}}
REPLIES=[{'id':'cccccccc-cccc-4ccc-8ccc-ccccccccccc1','listing_id':'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','user_id':'u1','author_name':'Alice','body':'Une place disponible ?','created_at':'2027-03-02T09:00:00Z'}]
class H(http.server.BaseHTTPRequestHandler):
    def _cors(s):
        o=s.headers.get('Origin')
        if o: s.send_header('Access-Control-Allow-Origin',o); s.send_header('Access-Control-Allow-Headers','Authorization,Content-Type'); s.send_header('Access-Control-Allow-Methods','GET,POST,PATCH,DELETE,OPTIONS')
    def do_OPTIONS(s): s.send_response(204); s._cors(); s.end_headers()
    def do_PATCH(s):
        n=int(s.headers.get('content-length') or 0); ME.update(json.loads(s.rfile.read(n) or b'{}'))
        d=json.dumps(ME).encode(); s.send_response(200); s.send_header('content-type','application/json'); s._cors(); s.end_headers(); s.wfile.write(d)
    def do_POST(s):
        if s.path=='/me/federation/refresh':
            ME['federation_data']={'fetched_at':'2026-12-20T13:00:00.000Z','key':'k','warnings':[],
              'fide':{'source':'FIDE','source_url':'https://ratings.fide.com/profile/4123456','name':'Dupont, Marie','federation':'France','title':None,'birth_year':1985,'ratings':{'standard':1889,'rapid':1948,'blitz':None}},
              'ffe':{'source':'FFE','source_url':'https://www.echecs.asso.fr/FicheJoueur.aspx?Id=555123','licence':'K12345','name':'DUPONT Marie','affiliation':'A','category':'SenF','club':'CE Vitrolles','ratings':{'standard':1889,'rapid':1948,'blitz':2140},'rating_status':{'standard':'F','rapid':'F','blitz':'N'}}}
            d=json.dumps(ME['federation_data']).encode(); c=200
        else: d=b'{}'; c=404
        s.send_response(c); s.send_header('content-type','application/json'); s._cors(); s.end_headers(); s.wfile.write(d)
    def do_DELETE(s):
        if s.path=='/me': DELETED.append(1); s.send_response(204); s._cors(); s.end_headers()
        else: s.send_response(404); s._cors(); s.end_headers()
    def do_GET(s):
        if s.path=='/me':
            b=ME if not DELETED else {'error':{'code':'PROFILE_NOT_FOUND','message':'x'}}; c=200 if not DELETED else 404
        elif s.path=='/admin/import/status': b={'last_run_at':'2026-12-20T10:05:00Z','last_mode':'manual','last_admin':'Olivier Pleynet','valid':412,'past':38}; c=200
        elif s.path.startswith('/cities'):
            b=[{'code':'69123','name':'Lyon','department_code':'69','department_name':'Rhône','postcodes':['69001'],'label':'Lyon (69)'},{'code':'27385','name':'Lyons-la-Forêt','department_code':'27','department_name':'Eure','postcodes':['27480'],'label':'Lyons-la-Forêt (27)'}]; c=200
        elif s.path.startswith('/me/history/'):
            sec=s.path.split('/')[3].split('?')[0]; q=parse_qs(urlparse(s.path).query)
            ev={'id':EID,'name':'Open de Paris','city':'Paris','country':'FR','start_date':'2027-03-17','end_date':'2027-03-21'}
            old=dict(ev,name='Open de Nice',city='Nice',id='33333333-3333-3333-3333-333333333333',start_date='2026-11-01',end_date='2026-11-03')
            li=lambda i,city,**o: dict({'id':i,'kind':'carpool','mode':'offer','city':city,'date_from':'2027-03-16','date_to':None,'seats':3,'status':'active'},**o)
            items={'annonces':[{'at':'x','listing':li('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3','Lille (59)'),'event':ev},{'at':'x','listing':li('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1','Paris 11e',kind='housing',status='closed',date_to='2027-03-21'),'event':ev},{'at':'x','listing':li('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa9','Lyon (69)',date_from='2026-11-02'),'event':old}],
              'candidatures':[{'at':'x','listing':li('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','Paris (75)'),'event':ev,'request':{'id':'r1','status':'pending','city':'Mâcon (71)'}}],
              'reponses':[{'at':'x','listing':li('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','Paris (75)'),'event':ev,'reply':{'id':'p1','body':'Une place disponible ? <b>merci</b>'}}],
              'trajets':[{'at':'x','role':'passenger','listing':li('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa9','Lyon (69)',date_from='2026-11-02'),'event':old}]}.get(sec,[])
            b={'items':items,'page':int(q.get('page',['1'])[0]),'pageSize':20,'total':len(items)}; c=200
        elif s.path.startswith('/stats'):
            b={'users':{'total':1240,'recent':18},'tournaments':{'total':635,'upcoming':629,'past':6},'carpools':None,'housing':None,'forum':None,'market':None,'generatedAt':'2027-03-10T12:00:00Z'}; c=200
        elif s.path.startswith('/listings?'):
            q=parse_qs(urlparse(s.path).query); k=q.get('kind',['carpool'])[0]; SEEN.append({kk:v[0] for kk,v in q.items()})
            ev={'id':EID,'name':'Open de Paris','city':'Paris','country':'FR','start_date':'2027-03-17','end_date':'2027-03-21','department':'75','region':'11'}
            items=[dict(x,event=ev) for x in LST if x['kind']==k]
            b={'items':items,'page':int(q.get('page',['1'])[0]),'pageSize':20,'total':120}; c=200
        elif '/listings' in s.path and s.path.startswith('/events/'): b={'items':LST}; c=200
        elif s.path.startswith('/listings/'):
            i=s.path.split('/')[2]; m=[x for x in LST if x['id']==i]
            b=dict({'listing':m[0],'replies':[r for r in REPLIES if r['listing_id']==i]},**dict({'stay':None},**detail(m,i))) if m else {'error':{'code':'NOT_FOUND','message':'x'}}; c=200 if m else 404
        elif s.path.startswith('/geo/france'): b=GEO; c=200
        elif s.path=='/_seen': b=SEEN; c=200
        elif s.path.startswith('/events/search'):
            q=parse_qs(urlparse(s.path).query); SEEN.append({k:v[0] for k,v in q.items()}); b={"items":EV,"page":int(q.get('page',['1'])[0]),"pageSize":20,"total":640}; c=200
        elif s.path.endswith(EV[0]['id']): b=EV[0]; c=200
        else: b={"error":{"code":"NOT_FOUND","message":"x"}}; c=404
        d=json.dumps(b).encode(); s.send_response(c); s.send_header('content-type','application/json'); s._cors(); s.end_headers(); s.wfile.write(d)
    def log_message(*a): pass
http.server.HTTPServer(('127.0.0.1',8788),H).serve_forever()
