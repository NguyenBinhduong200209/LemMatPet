import 'dotenv/config';
import mongoose from 'mongoose';
const schema=new mongoose.Schema({}, {strict:false,timestamps:true});
const Service=mongoose.model('NormalizeService',schema,'services');
await mongoose.connect(process.env.MONGODB_URI||'mongodb://127.0.0.1:27017/lem_mat_pet');
const services=[{serviceName:'Tắm & vệ sinh',description:'Tắm sạch, sấy khô và vệ sinh cơ bản.',basePrice:180000,estimatedDuration:60,isActive:true},{serviceName:'Cắt tỉa',description:'Cắt tỉa lông theo nhu cầu.',basePrice:320000,estimatedDuration:90,isActive:true},{serviceName:'Cạo lông',description:'Cạo lông gọn gàng, an toàn.',basePrice:220000,estimatedDuration:60,isActive:true}];
for(const service of services)await Service.findOneAndUpdate({serviceName:service.serviceName},{$set:service},{upsert:true,new:true});
console.log('Ensured 3 standard selectable services.');
await mongoose.disconnect();
