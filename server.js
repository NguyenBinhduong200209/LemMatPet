import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use(express.json());
app.use(express.static(__dirname));

const customerSchema = new mongoose.Schema({ fullName:{type:String,required:true}, phone:{type:String,required:true,unique:true}, email:String, address:String, dateOfBirth:Date, preferredContact:{type:String,default:'Điện thoại'}, customerNote:String, loyaltyPoints:{type:Number,default:0}, customerStatus:{type:String,default:'Đang hoạt động'} },{timestamps:true});
const petSchema = new mongoose.Schema({ customerId:{type:mongoose.Schema.Types.ObjectId,ref:'Customer',required:true,validate:{validator:async value=>Boolean(await Customer.exists({_id:value})),message:'Chủ thú cưng không tồn tại trong hệ thống.'}}, petName:{type:String,required:true}, species:{type:String,default:'Chó'}, breed:String, gender:String, dateOfBirth:Date, weight:Number, size:String, coatType:String, coatCondition:String, color:String, sterilized:Boolean, vaccinationStatus:String, healthConditions:String, behaviorNote:String, groomingNote:String, photoUrl:String, lastServiceDate:Date },{timestamps:true});
const serviceSchema = new mongoose.Schema({ serviceName:{type:String,required:true}, description:String, petSize:String, basePrice:{type:Number,required:true}, estimatedDuration:Number, isActive:{type:Boolean,default:true} },{timestamps:true});
const appointmentSchema = new mongoose.Schema({ customerId:{type:mongoose.Schema.Types.ObjectId,ref:'Customer',required:true}, petId:{type:mongoose.Schema.Types.ObjectId,ref:'Pet',required:true}, appointmentDate:{type:Date,required:true}, startTime:{type:String,required:true}, endTime:String, staffName:String, status:{type:String,enum:['pending','confirmed','in-progress','completed','cancelled'],default:'pending'}, bookingSource:{type:String,default:'Đến trực tiếp'}, customerRequest:String, checkInTime:Date, checkOutTime:Date, cancellationReason:String },{timestamps:true});
const appointmentServiceSchema = new mongoose.Schema({ appointmentId:{type:mongoose.Schema.Types.ObjectId,ref:'Appointment',required:true}, serviceId:{type:mongoose.Schema.Types.ObjectId,ref:'Service',required:true}, quantity:{type:Number,default:1}, price:{type:Number,required:true}, discount:{type:Number,default:0}, note:String },{timestamps:true});
const paymentSchema = new mongoose.Schema({ appointmentId:{type:mongoose.Schema.Types.ObjectId,ref:'Appointment',required:true}, subtotal:Number, discountAmount:{type:Number,default:0}, extraFee:{type:Number,default:0}, totalAmount:{type:Number,required:true}, paymentMethod:String, paymentStatus:{type:String,default:'unpaid'}, paidAt:Date, transactionCode:String, note:String },{timestamps:true});
const groomingRecordSchema = new mongoose.Schema({ appointmentId:{type:mongoose.Schema.Types.ObjectId,ref:'Appointment'}, petId:{type:mongoose.Schema.Types.ObjectId,ref:'Pet',required:true}, serviceDate:{type:Date,required:true,default:Date.now}, staffName:String, healthConditions:String, coatCondition:String, behaviorNote:String, servicesPerformed:String, productsUsed:String, recommendation:String, nextRecommendedDate:Date },{timestamps:true});
export const Customer=mongoose.model('Customer',customerSchema); export const Pet=mongoose.model('Pet',petSchema); export const Service=mongoose.model('Service',serviceSchema); export const Appointment=mongoose.model('Appointment',appointmentSchema); export const AppointmentService=mongoose.model('AppointmentService',appointmentServiceSchema); export const Payment=mongoose.model('Payment',paymentSchema); export const GroomingRecord=mongoose.model('GroomingRecord',groomingRecordSchema);

const asyncRoute=handler=>(req,res,next)=>Promise.resolve(handler(req,res,next)).catch(next);
async function validateDuplicates(Model,payload,id){const excluded=id?{_id:{$ne:id}}:{};const exists=async query=>Boolean(await Model.exists({...query,...excluded}));if(Model.modelName==='Customer'){if(payload.fullName&&await exists({fullName:payload.fullName}))throw Object.assign(new Error('Tên khách hàng đã tồn tại. Vui lòng kiểm tra lại.'),{status:409});if(payload.email&&await exists({email:payload.email}))throw Object.assign(new Error('Email này đã được sử dụng.'),{status:409});if(payload.phone&&await exists({phone:payload.phone}))throw Object.assign(new Error('Số điện thoại này đã được sử dụng.'),{status:409})}if(Model.modelName==='Pet'&&payload.petName&&payload.customerId&&await exists({petName:payload.petName,customerId:payload.customerId}))throw Object.assign(new Error('Khách hàng này đã có thú cưng trùng tên.'),{status:409});if(Model.modelName==='Appointment'&&payload.petId&&payload.appointmentDate&&payload.startTime&&await exists({petId:payload.petId,appointmentDate:payload.appointmentDate,startTime:payload.startTime}))throw Object.assign(new Error('Thú cưng này đã có lịch hẹn vào khung giờ đã chọn.'),{status:409});}
function crud(pathName, Model) {
  app.get(`/api/${pathName}`, asyncRoute(async (req, res) => {
    res.json(await Model.find().sort({ createdAt: -1 }));
  }));
  app.post(`/api/${pathName}`, asyncRoute(async (req, res) => {
    await validateDuplicates(Model, req.body);
    res.status(201).json(await Model.create(req.body));
  }));
  app.patch(`/api/${pathName}/:id`, asyncRoute(async (req, res) => {
    const current = await Model.findById(req.params.id);
    if (!current) throw Object.assign(new Error('Không tìm thấy dữ liệu cần cập nhật.'), { status: 404 });
    await validateDuplicates(Model, { ...current.toObject(), ...req.body }, req.params.id);
    const updated = await Model.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    res.json(updated);
  }));
  app.delete(`/api/${pathName}/:id`, asyncRoute(async (req, res) => {
    const deleted = await Model.findByIdAndDelete(req.params.id);
    if (!deleted) throw Object.assign(new Error('Không tìm thấy dữ liệu cần xóa.'), { status: 404 });
    res.status(204).end();
  }));
}
crud('customers',Customer); crud('pets',Pet); crud('services',Service); crud('appointments',Appointment); crud('appointment-services',AppointmentService); crud('payments',Payment); crud('grooming-records',GroomingRecord);
app.get('/api/dashboard',asyncRoute(async(req,res)=>{const [customers,pets,services,appointments,payments,groomingRecords]=await Promise.all([Customer.find(),Pet.find().populate('customerId'),Service.find(),Appointment.find().populate('customerId petId'),Payment.find().populate({path:'appointmentId',populate:['customerId','petId']}),GroomingRecord.find().populate('petId appointmentId')]);const details=await AppointmentService.find().populate('serviceId');const history=groomingRecords.map(record=>{const data=record.toObject();return {...data,appointmentId:data.appointmentId||{appointmentDate:data.serviceDate}}});res.json({customers,pets,services,appointments,payments,appointmentServices:details,groomingRecords:history})}));
app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'index.html')));
app.use((err,req,res,next)=>{console.error(err);if(err?.code===11000)return res.status(409).json({message:'Dữ liệu đã tồn tại. Vui lòng kiểm tra lại.'});if(err?.name==='ValidationError')return res.status(400).json({message:Object.values(err.errors).map(item=>item.message).join(' ')});res.status(err.status||500).json({message:err.message||'Máy chủ gặp lỗi khi xử lý dữ liệu. Vui lòng thử lại.'})});

async function seedDatabase(){
  if(await Customer.countDocuments()) return;
  const customers=await Customer.insertMany([{fullName:'Minh Anh',phone:'090 123 4567',loyaltyPoints:320},{fullName:'Thu Hà',phone:'098 456 8921',loyaltyPoints:180},{fullName:'Quang Huy',phone:'091 778 3355',loyaltyPoints:95},{fullName:'Mai Phương',phone:'093 246 9138',loyaltyPoints:460}]);
  const pets=await Pet.insertMany([{customerId:customers[0]._id,petName:'Mochi',breed:'Poodle',gender:'Cái',weight:4.2,size:'Nhỏ',behaviorNote:'Sợ máy sấy, cần làm nhẹ nhàng'},{customerId:customers[1]._id,petName:'Luna',breed:'Pomeranian',gender:'Cái',weight:3.8,size:'Nhỏ',healthConditions:'Da nhạy cảm, dùng sữa tắm dịu nhẹ'},{customerId:customers[2]._id,petName:'Corgi',breed:'Pembroke Corgi',gender:'Đực',weight:11,size:'Vừa',behaviorNote:'Hiền, nhiều lông rụng'},{customerId:customers[3]._id,petName:'Bơ',breed:'Golden Retriever',gender:'Đực',weight:25,size:'Lớn',behaviorNote:'Dễ hợp tác, thích bánh thưởng'}]);
  const services=await Service.insertMany([{serviceName:'Tắm & sấy',description:'Làm sạch sâu và sấy khô toàn bộ lông.',basePrice:150000,estimatedDuration:60},{serviceName:'Cắt tỉa toàn thân',description:'Tạo kiểu theo giống và mong muốn của chủ.',basePrice:280000,estimatedDuration:90},{serviceName:'Vệ sinh tai',description:'Làm sạch tai và kiểm tra dấu hiệu kích ứng.',basePrice:50000,estimatedDuration:15},{serviceName:'Cắt móng',description:'Cắt móng an toàn, xử lý móng sắc nhọn.',basePrice:40000,estimatedDuration:15},{serviceName:'Tắm trị liệu',description:'Chăm sóc da/lông với sản phẩm chuyên dụng.',basePrice:220000,estimatedDuration:60},{serviceName:'Gỡ rối lông',description:'Xử lý lông rối, giữ lông mềm mượt.',basePrice:100000,estimatedDuration:30}]);
  const today=new Date(); const appts=await Appointment.insertMany([{customerId:customers[0]._id,petId:pets[0]._id,appointmentDate:today,startTime:'09:00',endTime:'10:30',staffName:'Hương',status:'confirmed'},{customerId:customers[1]._id,petId:pets[1]._id,appointmentDate:today,startTime:'10:30',endTime:'11:30',staffName:'Lan',status:'in-progress'},{customerId:customers[2]._id,petId:pets[2]._id,appointmentDate:today,startTime:'13:30',endTime:'14:30',staffName:'Hương',status:'pending'},{customerId:customers[3]._id,petId:pets[3]._id,appointmentDate:today,startTime:'15:00',endTime:'16:30',staffName:'Lan',status:'confirmed'}]);
  await AppointmentService.insertMany([{appointmentId:appts[0]._id,serviceId:services[0]._id,price:150000},{appointmentId:appts[0]._id,serviceId:services[1]._id,price:280000},{appointmentId:appts[1]._id,serviceId:services[4]._id,price:220000},{appointmentId:appts[2]._id,serviceId:services[0]._id,price:150000},{appointmentId:appts[2]._id,serviceId:services[3]._id,price:40000}]);
  await Payment.insertMany([{appointmentId:appts[0]._id,subtotal:430000,totalAmount:430000,paymentMethod:'Chuyển khoản',paymentStatus:'paid',paidAt:today,transactionCode:'TT-240801'},{appointmentId:appts[1]._id,subtotal:220000,totalAmount:220000,paymentMethod:'Tiền mặt',paymentStatus:'paid',paidAt:today,transactionCode:'TT-240798'}]);
}
async function seedHistoryRecords(){
  if(await GroomingRecord.countDocuments()) return;
  const [mochi,luna]=await Promise.all([Pet.findOne({petName:'Mochi'}),Pet.findOne({petName:'Luna'})]);
  const [minhAnh,thuHa]=await Promise.all([Customer.findOne({fullName:'Minh Anh'}),Customer.findOne({fullName:'Thu Hà'})]);
  if(!mochi||!luna||!minhAnh||!thuHa) return;
  const visits=await Appointment.insertMany([{customerId:minhAnh._id,petId:mochi._id,appointmentDate:new Date('2026-05-12'),startTime:'09:30',endTime:'10:40',staffName:'Hương',status:'completed'},{customerId:minhAnh._id,petId:mochi._id,appointmentDate:new Date('2026-06-18'),startTime:'14:00',endTime:'15:20',staffName:'Lan',status:'completed'},{customerId:thuHa._id,petId:luna._id,appointmentDate:new Date('2026-07-09'),startTime:'10:00',endTime:'11:10',staffName:'Hương',status:'completed'}]);
  await GroomingRecord.insertMany([{appointmentId:visits[0]._id,petId:mochi._id,staffName:'Hương',servicesPerformed:'Tắm & sấy, vệ sinh tai',healthConditions:'Da khỏe, không có kích ứng',coatCondition:'Lông hơi rối vùng ngực',behaviorNote:'Hơi sợ máy sấy, hợp tác tốt khi nghỉ giữa chừng',recommendation:'Chải lông mỗi ngày, quay lại sau 4 tuần'},{appointmentId:visits[1]._id,petId:mochi._id,staffName:'Lan',servicesPerformed:'Tắm & sấy, cắt tỉa toàn thân',healthConditions:'Da khỏe, không có dấu hiệu bất thường',coatCondition:'Lông mềm, ít rối hơn lần trước',behaviorNote:'Vẫn nhạy cảm với máy sấy nhưng hợp tác tốt',recommendation:'Duy trì lịch chăm sóc 4–6 tuần/lần'},{appointmentId:visits[2]._id,petId:luna._id,staffName:'Hương',servicesPerformed:'Tắm trị liệu',healthConditions:'Da nhạy cảm, không có mẩn đỏ sau tắm',coatCondition:'Lông khô nhẹ, đã dưỡng ẩm',behaviorNote:'Hiền, hơi lo lắng khi nghe tiếng nước',recommendation:'Tiếp tục dùng sữa tắm dịu nhẹ'}]);
}
async function seedPaginationDemoData(){
  const target=100;
  const existingServices=await Service.find();
  if(existingServices.length<target) await Service.insertMany(Array.from({length:target-existingServices.length},(_,i)=>({serviceName:`Dịch vụ mẫu ${existingServices.length+i+1}`,description:'Dữ liệu thử nghiệm cho phân trang và tìm kiếm.',petSize:'Mọi kích thước',basePrice:80000+(i%6)*20000,estimatedDuration:30+(i%4)*15})));
  const customers=await Customer.find();
  if(customers.length<target){const additions=Array.from({length:target-customers.length},(_,i)=>({fullName:`Khách hàng mẫu ${String(customers.length+i+1).padStart(3,'0')}`,phone:`098${String(1000000+customers.length+i).slice(-7)}`,loyaltyPoints:(i*15)%500}));await Customer.insertMany(additions);}
  const allCustomers=await Customer.find(); const pets=await Pet.find();
  if(pets.length<target){const need=target-pets.length;await Pet.insertMany(Array.from({length:need},(_,i)=>({customerId:allCustomers[(pets.length+i)%allCustomers.length]._id,petName:`Bé Pet ${String(pets.length+i+1).padStart(3,'0')}`,species:'Chó',breed:['Poodle','Corgi','Golden Retriever','Pomeranian','Shiba Inu'][i%5],gender:i%2?'Cái':'Đực',weight:3+(i%25),size:['Nhỏ','Vừa','Lớn'][i%3],healthConditions:'Dữ liệu mẫu: sức khỏe ổn định',coatCondition:'Dữ liệu mẫu: lông bình thường',behaviorNote:'Dữ liệu mẫu: hợp tác tốt'})));}
  const allPets=await Pet.find(), services=await Service.find(), appointments=await Appointment.find();
  if(appointments.length<target){const need=target-appointments.length;const added=await Appointment.insertMany(Array.from({length:need},(_,i)=>{const pet=allPets[(appointments.length+i)%allPets.length];return {customerId:pet.customerId,petId:pet._id,appointmentDate:new Date(2026,7,(i%28)+1),startTime:`${String(8+i%10).padStart(2,'0')}:00`,endTime:`${String(9+i%10).padStart(2,'0')}:00`,staffName:i%2?'Lan':'Hương',status:['pending','confirmed','in-progress','completed'][i%4]}}));await AppointmentService.insertMany(added.map((appointment,i)=>({appointmentId:appointment._id,serviceId:services[i%services.length]._id,price:services[i%services.length].basePrice})));}
  const allAppointments=await Appointment.find(), payments=await Payment.find();
  if(payments.length<target){const need=target-payments.length;await Payment.insertMany(Array.from({length:need},(_,i)=>({appointmentId:allAppointments[(payments.length+i)%allAppointments.length]._id,subtotal:120000+(i%7)*30000,totalAmount:120000+(i%7)*30000,paymentMethod:i%2?'Chuyển khoản':'Tiền mặt',paymentStatus:'paid',paidAt:new Date(),transactionCode:`DEMO-${String(payments.length+i+1).padStart(4,'0')}`})));}
}
async function renameDemoData(){
  const firstNames=['Anh','Bảo','Chi','Dũng','Em','Giang','Hà','Khánh','Linh','Minh','Ngân','Phúc','Quỳnh','Sơn','Thảo','Trâm','Uyên','Vy','Yến','Huy'];
  const lastNames=['Nguyễn','Trần','Lê','Phạm','Hoàng','Võ','Đặng','Bùi','Đỗ','Hồ'];
  const petNames=['Milo','Nâu','Bông','Mít','Đậu','Kem','Cún','Tít','Mơ','Sữa','Bắp','Tôm','Tí','Gạo','Mây','Bơ','Sim','Mít Ướt','Cà Phê','Bim'];
  const demoCustomers=await Customer.find({fullName:/^Khách hàng mẫu/});
  await Promise.all(demoCustomers.map((customer,index)=>Customer.findByIdAndUpdate(customer._id,{fullName:`${lastNames[index%lastNames.length]} ${firstNames[index%firstNames.length]} ${firstNames[Math.floor(index/firstNames.length)%firstNames.length]}`})));
  const demoPets=await Pet.find({petName:/^Bé Pet/});
  await Promise.all(demoPets.map((pet,index)=>Pet.findByIdAndUpdate(pet._id,{petName:`${petNames[index%petNames.length]} ${String(index+1).padStart(2,'0')}`})));
}
async function seedMultiPetTestData(){
  if(await Customer.exists({phone:'0909998888'})) return;
  const [lan,nam,mai]=await Customer.insertMany([{fullName:'Nguyễn Ngọc Lan',phone:'0909998888',customerNote:'Khách thử nghiệm nhiều thú cưng'},{fullName:'Trần Quốc Nam',phone:'0918887777',customerNote:'Khách thử nghiệm nhiều thú cưng'},{fullName:'Lê Thanh Mai',phone:'0937776666',customerNote:'Khách thử nghiệm nhiều thú cưng'}]);
  const pets=await Pet.insertMany([{customerId:lan._id,petName:'Bông',breed:'Poodle',gender:'Cái',weight:4.5,size:'Nhỏ',healthConditions:'Da nhạy cảm',coatCondition:'Lông xoăn, dễ rối',behaviorNote:'Hiền, sợ máy sấy'},{customerId:lan._id,petName:'Cà Rốt',breed:'Corgi',gender:'Đực',weight:11,size:'Vừa',healthConditions:'Khỏe mạnh',coatCondition:'Rụng lông theo mùa',behaviorNote:'Năng động'},{customerId:lan._id,petName:'Mèo Mun',species:'Mèo',breed:'Mèo ta',gender:'Cái',weight:3.8,size:'Nhỏ',healthConditions:'Khỏe mạnh',coatCondition:'Lông ngắn',behaviorNote:'Hơi nhát người lạ'},{customerId:nam._id,petName:'Bắp',breed:'Golden Retriever',gender:'Đực',weight:28,size:'Lớn',healthConditions:'Khỏe mạnh',coatCondition:'Lông dày',behaviorNote:'Rất thân thiện'},{customerId:nam._id,petName:'Mít',breed:'Pomeranian',gender:'Cái',weight:3.2,size:'Nhỏ',healthConditions:'Da khô nhẹ',coatCondition:'Lông dài',behaviorNote:'Hay sủa khi gặp chó lạ'},{customerId:mai._id,petName:'Tí Nâu',breed:'Shiba Inu',gender:'Đực',weight:9,size:'Vừa',healthConditions:'Khỏe mạnh',coatCondition:'Lông ngắn',behaviorNote:'Hợp tác tốt'},{customerId:mai._id,petName:'Sữa',breed:'Maltese',gender:'Cái',weight:3.5,size:'Nhỏ',healthConditions:'Không dị ứng',coatCondition:'Lông mượt',behaviorNote:'Hiền'}]);
  const service=await Service.findOne(); if(!service) return;
  const appointments=await Appointment.insertMany(pets.map((pet,index)=>({customerId:pet.customerId,petId:pet._id,appointmentDate:new Date(2026,7,10+index),startTime:`${String(9+index%5).padStart(2,'0')}:00`,endTime:`${String(10+index%5).padStart(2,'0')}:00`,staffName:index%2?'Hương':'Lan',status:'completed'})));
  await AppointmentService.insertMany(appointments.map(appointment=>({appointmentId:appointment._id,serviceId:service._id,price:service.basePrice})));
  await GroomingRecord.insertMany(appointments.map((appointment,index)=>({appointmentId:appointment._id,petId:pets[index]._id,serviceDate:appointment.appointmentDate,staffName:appointment.staffName,servicesPerformed:'Tắm & sấy, vệ sinh cơ bản',healthConditions:pets[index].healthConditions,coatCondition:pets[index].coatCondition,behaviorNote:pets[index].behaviorNote})));
}
mongoose.connect(process.env.MONGODB_URI||'mongodb://127.0.0.1:27017/lem_mat_pet').then(async()=>{await seedDatabase();await seedHistoryRecords();await seedPaginationDemoData();await renameDemoData();await seedMultiPetTestData();app.listen(process.env.PORT||3000,()=>console.log('Lem Mật Pet running at http://localhost:3000'))}).catch(err=>{console.error('MongoDB connection failed:',err.message);process.exit(1)});
