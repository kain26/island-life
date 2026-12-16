import {edition} from './decks.mjs'
// Fixed examples carry sample=true. Remaining content is original island material.
// Each unique id exists either in the shared draw pile or with a player.
const holding=(id,name,cost,income,energy,mortgage=0,sample=false)=>({id,name,cost,income,energy,mortgage,sample})
const stock=(id,price,sample=false)=>({id,name:'K01 交易日',effect:'stock',price,group:true,sample})
const lesson=(id,name,effect,cost,energy,desc,group=false,sample=false)=>({id,name,effect,cost,energy,desc,group,sample})
const risk=(id,name,effect,desc,group=false,sample=false)=>({id,name,effect,desc,group,sample})
const legacy={
  side:[
    holding('P01','摄影工作室',5000,3000,3,0,true),
    holding('P02','灯塔导览',1000,1600,2),holding('P03','港口翻译',2000,2200,2),
    holding('P04','周末花摊',800,900,1),holding('P05','航拍剪辑',4000,3500,3),
    holding('P06','民宿管家',1500,1400,1)
  ],
  finance:[
    stock('F01',20,true),stock('F02',5),stock('F03',30),stock('F04',10),
    {...holding('F05','港湾理财',5000,400,0),redeem:true},
    {...holding('F06','灯塔理财',10000,900,0),redeem:true}
  ],
  house:[
    {...holding('1-1-1','一室公寓',30000,1200,2,470000,true),desc:'总价 50 万元，参考区间 45–60 万元。'},
    holding('1-1-2','海边小铺',15000,1100,1,235000),
    holding('1-1-3','石屋民宿',22000,2000,2,278000),
    holding('1-1-4','观景公寓',8000,700,1,192000),
    holding('1-1-5','双拼别墅',55000,4500,2,645000),
    holding('1-1-6','码头车位',6000,500,1,34000)
  ],
  business:[
    {...holding('C06','自动售水机',30000,3000,3,0,true),units:3},
    holding('C01','环岛单车',6000,1200,1),holding('C02','海风书屋',12000,2100,2),
    holding('C03','帆船学校',38000,5100,3,62000),holding('C04','清晨烘焙',18000,2800,2),
    holding('C05','潮汐电站',65000,7200,3,35000),holding('C07','花园餐厅',24000,3500,2),
    holding('C08','港湾快递',9000,1500,1)
  ],
  market:[
    stock('M01',25),stock('M02',8),stock('M03',30),
    {id:'M04',name:'老街改造',effect:'sale',kind:'house',factor:1.3,group:true},
    {id:'M05',name:'收购邀约',effect:'sale',kind:'business',factor:1.8,group:true},
    {id:'M06',name:'港区扩建',effect:'sale',kind:'house',factor:1.15,group:true}
  ],
  see:[
    lesson('A01','职场技能','raise',6000,2,'月薪增加 4,000 元。',false,true),
    lesson('A02','财务顾问','advisor',8000,-1,'免除稽查罚款。',true,true),
    lesson('A03','经营课程','manager',5000,1,'现有和未来的企业月收入提升 50%。'),
    lesson('A04','海风训练营','gold',5000,1,'获得永久金翅膀，前进时可多掷一骰。'),
    lesson('A05','同伴互助','insurance',1800,0,'保留医疗保障，免受医疗支出影响。',true),
    lesson('A06','航海假期','rest',1000,-6,'恢复状态。',true),
    lesson('A07','团队研修','raise',4000,1,'月薪增加 4,000 元。',true),
    lesson('A08','静心时光','rest',0,-4,'卸下一些压力。'),
    lesson('A09','社区健走','rest',0,-3,'和岛民一起散步。',true),
    lesson('A10','股票研习','trader',3000,1,'后续卖出股票时，正收益部分加成 20%。')
  ],
  risk:[
    risk('R01','租金调整','rent','无自住房抵押贷款的家庭，房租每月增加 1,000 元。',true,true),
    risk('R02','伴侣失业','partner','暂停伴侣工资，获得 6 精力。可在后续回合替伴侣求职。',false,true),
    risk('R03','住院账单','medical','有医疗保障则免除，否则支付 5,000 元。'),
    risk('R04','合同纠纷','suit','拥有企业的每户支付 3,000 元并扣 1 精力，仅一次。',true),
    risk('R05','利率调整','rate','已有银行贷款的月利率增加 2 个百分点。',true),
    risk('R06','屋顶维修','repair','支付 2,000 元。'),
    risk('R07','照顾家人','family','有孩子的家庭消耗 2 精力。'),
    risk('R08','行程受阻','tired','消耗 1 精力。',true)
  ],
  project:[
    holding('S01','海上风场',1500000,800000,-6),holding('S02','岛际轮渡',500000,320000,-5),
    holding('S03','湿地保护',300000,100000,-12),holding('S04','国际帆船赛',5000000,2400000,-15),
    holding('S05','海洋研究所',1000000,400000,-10),holding('S06','远洋港口',10000000,5500000,-16),
    holding('S07','海岛合唱团',200000,60000,-8),holding('S08','珊瑚养护',600000,180000,-12)
  ],
  partner:[
    {id:'B01',name:'程序员',salary:15000,expense:6000,energy:3,sample:true},
    {id:'B02',name:'花艺师',salary:7000,expense:2500,energy:4},
    {id:'B03',name:'摄影师',salary:9000,expense:4000,energy:3},
    {id:'B04',name:'海员',salary:12000,expense:5500,energy:2},
    {id:'B05',name:'建筑师',salary:16000,expense:8000,energy:2},
    {id:'B06',name:'糕点师',salary:8000,expense:3000,energy:4}
  ]
}
export const catalog=Object.fromEntries(Object.entries(legacy).flatMap(([deck,list])=>list.map(c=>[c.id,{...c,deck}])))
export const packs=Object.fromEntries(Object.keys(legacy).map(k=>[k,edition.filter(c=>c.deck===k)]))
for(const card of edition)catalog[card.id]=card
export const costs={finance:200,side:200,business:200,house:200}
export const categories={finance:'金融',side:'副业',business:'企业',house:'地产',market:'行情',risk:'逆流',see:'觉察',project:'项目',partner:'相亲'}
