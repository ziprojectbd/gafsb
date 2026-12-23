import { MongoClient } from 'mongodb';
let client;
let db;
export async function getDb(){
  if(db) return db;
  if(!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not configured');
  try {
    client ||= new MongoClient(process.env.MONGODB_URI);
    if(!client.topology?.isConnected?.()) await client.connect();
    db=client.db(process.env.MONGODB_DB || 'mplay_wallet');
    await Promise.all([
      db.collection('users').createIndex({email:1},{unique:true}),
      db.collection('users').createIndex({walletId:1},{unique:true}),
      db.collection('transactions').createIndex({createdAt:-1}),
      db.collection('transactions').createIndex({reference:1},{unique:true}),
      db.collection('networks').createIndex({name:1}),
      db.collection('networks').createIndex({enabled:1}),
      db.collection('admin_logs').createIndex({createdAt:-1}),
      db.collection('admin_logs').createIndex({kind:1})
    ]);
    const networks=db.collection('networks');
    if(await networks.countDocuments({})===0){
      await networks.insertMany([
        {name:'Ethereum',symbol:'ETH',chain:'EVM',enabled:true,createdAt:new Date()},
        {name:'BNB Smart Chain',symbol:'BNB',chain:'EVM',enabled:true,createdAt:new Date()},
        {name:'Polygon',symbol:'POL',chain:'EVM',enabled:true,createdAt:new Date()},
        {name:'Arbitrum',symbol:'ARB',chain:'EVM',enabled:true,createdAt:new Date()},
        {name:'Optimism',symbol:'OP',chain:'EVM',enabled:true,createdAt:new Date()},
        {name:'Base',symbol:'BASE',chain:'EVM',enabled:true,createdAt:new Date()},
        {name:'Solana',symbol:'SOL',chain:'Solana',enabled:true,createdAt:new Date()},
        {name:'Tron',symbol:'TRX',chain:'Tron',enabled:true,createdAt:new Date()},
        {name:'Other',symbol:'',chain:'Other',enabled:true,createdAt:new Date()}
      ]);
    }
    return db;
  } catch (e) {
    console.error('Database connection failed:', e?.message);
    throw e;
  }
}
