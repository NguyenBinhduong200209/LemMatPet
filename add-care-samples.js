import 'dotenv/config';
import mongoose from 'mongoose';

const schema=new mongoose.Schema({}, {strict:false,timestamps:true});
const Customer=mongoose.model('CareCustomer',schema,'customers');
const Pet=mongoose.model('CarePet',schema,'pets');
const Service=mongoose.model('CareService',schema,'services');
const Appointment=mongoose.model('CareAppointment',schema,'appointments');
const AppointmentService=mongoose.model('CareAppointmentService',schema,'appointmentservices');
const GroomingRecord=mongoose.model('CareGroomingRecord',schema,'groomingrecords');

await mongoose.connect(process.env.MONGODB_URI||'mongodb://127.0.0.1:27017/lem_mat_pet');
if(await Customer.exists({phone:'0909002001'})){console.log('Care reminder sample data already exists.');await mongoose.disconnect();process.exit(0)}
const firstNames=['An','Bình','Chi','Dũng','Giang','Hà','Khoa','Linh','Minh','Ngân'];
const petNames=['Kem','Bông','Mít','Đậu','Tít','Cún','Bắp','Mây','Tôm','Na','Sữa','Milo','Mơ','Bơ','Nâu','Mun','Sim','Cà Rốt','Bé Na','Bánh'];
const dogBreeds=['Poodle','Corgi','Pomeranian','Shiba Inu','Golden Retriever'];
const catBreeds=['Mèo Anh lông ngắn','Mèo Ba Tư','Scottish Fold','Mèo ta'];
const [bathService,groomService]=await Promise.all([Service.findOne({serviceName:/Tắm/}),Service.findOne({serviceName:/Cắt tỉa/})]);
if(!bathService||!groomService)throw new Error('Chưa có dịch vụ tắm hoặc cắt tỉa.');
const customers=await Customer.insertMany(Array.from({length:10},(_,index)=>({fullName:`Khách mẫu ${firstNames[index]}`,phone:`09090020${String(index+1).padStart(2,'0')}`,email:`khachmau${index+1}@example.com`,customerNote:'Dữ liệu mẫu chăm sóc định kỳ'})));
const pets=await Pet.insertMany(Array.from({length:20},(_,index)=>{const isCat=index%3===1;return {customerId:customers[Math.floor(index/2)]._id,petName:petNames[index],species:isCat?'Mèo':'Chó',breed:isCat?catBreeds[index%catBreeds.length]:dogBreeds[index%dogBreeds.length],gender:index%2?'Cái':'Đực',weight:isCat?3.5+index/10:4+index/2,healthConditions:'Khỏe mạnh',coatCondition:isCat?'Lông mềm, cần chải định kỳ':'Lông bình thường',behaviorNote:'Hợp tác tốt'}}));
const rows=pets.map((pet,index)=>{const isBath=index<10;const date=isBath?new Date(2026,6,8+index):new Date(2026,5,10+(index-10)*2);return {pet,date,service:isBath?bathService:groomService,performed:isBath?'Tắm & sấy, vệ sinh tai':'Cắt tỉa toàn thân'}});
const appointments=await Appointment.insertMany(rows.map((row,index)=>({customerId:row.pet.customerId,petId:row.pet._id,appointmentDate:row.date,startTime:`${String(8+index%7).padStart(2,'0')}:00`,endTime:`${String(9+index%7).padStart(2,'0')}:00`,staffName:index%2?'Hương':'Lan',status:'completed'})));
await AppointmentService.insertMany(appointments.map((appointment,index)=>({appointmentId:appointment._id,serviceId:rows[index].service._id,price:rows[index].service.basePrice})));
await GroomingRecord.insertMany(appointments.map((appointment,index)=>({appointmentId:appointment._id,petId:rows[index].pet._id,serviceDate:appointment.appointmentDate,staffName:appointment.staffName,servicesPerformed:rows[index].performed,healthConditions:'Khỏe mạnh',coatCondition:'Lông sạch, cần chăm sóc định kỳ',behaviorNote:'Hợp tác tốt',recommendation:'Nhắc lịch định kỳ'})));
console.log('Added 20 care reminder sample records.');
await mongoose.disconnect();
