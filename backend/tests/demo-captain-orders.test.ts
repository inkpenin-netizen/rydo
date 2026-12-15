import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publishTestOrder } from '../src/demo/captain-orders.js';
import { saveRecord } from '../src/demo/service.js';
import { seedWorkspace } from '../src/demo/seed.js';
import { listForCaptain } from '../src/delivery/service.js';

test('manual demo orders publish once to test deliveries and remain hidden from live captains', async () => {
 const workspace=seedWorkspace();
 const row=saveRecord(workspace,'orders',null,{name:'App test',customer:'Test customer',city:'Erode',area:'Central',paymentMethod:'PREPAID',amount:19900,distanceKm:4,package:'Test parcel'},'Test admin');
 const quotes:any[]=[]; const orders:any[]=[];
 const db:any={
  deliveryDispatchSettings: { findUnique: async () => ({ radiusEnabled: true, radiusMeters: 5000 }) },
  captainAccount: { findUnique: async () => ({ latitude: 11.341, longitude: 77.7172, locationAccuracy: 10, locationUpdatedAt: new Date() }) },
  deliveryQuote:{create:async({data}:any)=>{const q={id:'quote-1',...data};quotes.push(q);return q;}},
  deliveryOrder:{
   findUnique:async({where}:any)=>where.activeCaptainKey ? null : orders.find(o=>o.environment===where.environment_externalOrderId.environment&&o.externalOrderId===where.environment_externalOrderId.externalOrderId),
   create:async({data}:any)=>{orders.push({id:'order-1',status:'requested',captainId:null,...data});return orders.at(-1);},
   findMany:async({where}:any)=>orders.filter(o=>o.environment===where.environment&&where.OR.some((rule:any)=>rule.captainId?o.captainId===rule.captainId: o.status===rule.status&&o.assignmentDeadline>rule.assignmentDeadline.gt)),
  },
 };
 for(const seed of workspace.modules.orders.filter(o=>o!==row)) await publishTestOrder(db,seed);
 assert.equal(orders.length,0);
 await publishTestOrder(db,row); await publishTestOrder(db,row);
 assert.equal(orders.length,1);assert.equal(quotes.length,1);
 // Admin entry of INR 199 is sent as 19900 paise; captain receives INR 159.20.
 assert.equal(orders[0].environment,'test');assert.equal(quotes[0].farePaise,19900);assert.equal(quotes[0].captainFeePaise,15920);
 assert.equal(quotes[0].captainFeePaise / 100,159.20);
 assert.equal(orders[0].externalOrderId,`demo:${row.id}`);
 assert.equal(orders[0].pickup.latitude,11.341);
 assert.equal(orders[0].pickup.longitude,77.7172);
 const captain={id:'captain-1',name:'Captain',phone:'+919876543210',vehicleNumber:'TEST123',online:true,kycApproved:false};
 assert.equal((await listForCaptain(db,'test',captain)).length,1);
 assert.equal((await listForCaptain(db,'test',{...captain,online:false})).length,0);
 assert.equal((await listForCaptain(db,'live',{...captain,kycApproved:true})).length,0);
});
