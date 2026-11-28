import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Ảnh được nén tại trình duyệt trước khi gửi. Giới hạn này đủ cho một album
// trước/sau của một lần chăm sóc, nhưng vẫn tránh nhận tải lên quá lớn.
app.use(express.json({limit:'12mb'}));
const hosted = process.env.VERCEL === '1';
let databaseReady;
if (hosted) {
  app.use('/api', async (req, res, next) => {
    if (!process.env.MONGODB_URI || !process.env.SESSION_SECRET || !process.env.ADMIN_PASSWORD) {
      return res.status(503).json({message:'Chưa cấu hình kết nối hoặc tài khoản trên máy chủ.'});
    }
    try {
      databaseReady ??= mongoose.connect(process.env.MONGODB_URI, {serverSelectionTimeoutMS:8000})
        .then(async () => { await seedAdmin(); await syncPriceList(); })
        .catch(error => { databaseReady = undefined; throw error; });
      await databaseReady;
      next();
    } catch {
      res.status(503).json({message:'Chưa thể kết nối cơ sở dữ liệu.'});
    }
  });
} else {
  app.get('/vendor/exceljs.min.js', (req,res) => res.sendFile(path.join(__dirname,'node_modules/exceljs/dist/exceljs.min.js')));
  app.use(express.static(__dirname));
}
export default app;

const SOFT_DELETE_DAYS=30;
const softDeleteFields={deletedAt:{type:Date,default:null,index:{expires:SOFT_DELETE_DAYS*24*60*60}},deletedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',default:null},deletionBatch:{type:String,default:null,index:true}};

const customerSchema = new mongoose.Schema({ fullName:{type:String,required:true}, phone:{type:String,required:true,unique:true}, email:String, address:String, dateOfBirth:Date, preferredContact:{type:String,default:'Điện thoại'}, customerNote:String, loyaltyPoints:{type:Number,default:0}, customerStatus:{type:String,default:'Đang hoạt động'} },{timestamps:true});
const petSchema = new mongoose.Schema({ customerId:{type:mongoose.Schema.Types.ObjectId,ref:'Customer',required:true,validate:{validator:async value=>Boolean(await Customer.exists({_id:value})),message:'Chủ thú cưng không tồn tại trong hệ thống.'}}, petName:{type:String,required:true}, species:{type:String,default:'Chó'}, breed:String, gender:String, dateOfBirth:Date, weight:Number, size:String, coatType:String, coatCondition:String, color:String, sterilized:Boolean, vaccinationStatus:String, healthConditions:String, behaviorNote:String, groomingNote:String, photoUrl:String, lastServiceDate:Date },{timestamps:true});
const serviceSchema = new mongoose.Schema({ serviceName:{type:String,required:true}, description:String, petSize:String, species:String, basePrice:{type:Number,required:true}, estimatedDuration:Number, isActive:{type:Boolean,default:true} },{timestamps:true});
const appointmentSchema = new mongoose.Schema({ customerId:{type:mongoose.Schema.Types.ObjectId,ref:'Customer',required:true}, petId:{type:mongoose.Schema.Types.ObjectId,ref:'Pet',required:true}, appointmentDate:{type:Date,required:true}, startTime:{type:String,required:true}, endTime:String, staffName:String, status:{type:String,enum:['pending','confirmed','in-progress','completed','cancelled'],default:'pending'}, bookingSource:{type:String,default:'Đến trực tiếp'}, customerRequest:String, checkInTime:Date, checkOutTime:Date, cancellationReason:String },{timestamps:true});
const appointmentServiceSchema = new mongoose.Schema({ appointmentId:{type:mongoose.Schema.Types.ObjectId,ref:'Appointment',required:true}, serviceId:{type:mongoose.Schema.Types.ObjectId,ref:'Service',required:true}, quantity:{type:Number,default:1}, price:{type:Number,required:true}, discount:{type:Number,default:0}, note:String },{timestamps:true});
const paymentSchema = new mongoose.Schema({ appointmentId:{type:mongoose.Schema.Types.ObjectId,ref:'Appointment',required:true}, subtotal:Number, discountAmount:{type:Number,default:0}, extraFee:{type:Number,default:0}, totalAmount:{type:Number,required:true}, paymentMethod:String, paymentStatus:{type:String,default:'unpaid'}, paidAt:Date, transactionCode:String, note:String },{timestamps:true});
const groomingRecordSchema = new mongoose.Schema({ appointmentId:{type:mongoose.Schema.Types.ObjectId,ref:'Appointment'}, petId:{type:mongoose.Schema.Types.ObjectId,ref:'Pet',required:true}, serviceDate:{type:Date,required:true,default:Date.now}, staffName:String, healthConditions:String, coatCondition:String, behaviorNote:String, servicesPerformed:String, productsUsed:String, recommendation:String, nextRecommendedDate:Date, beforePhotos:{type:[String],default:[]}, afterPhotos:{type:[String],default:[]} },{timestamps:true});
groomingRecordSchema.add({photoUrl:String});
const userSchema = new mongoose.Schema({ username:{type:String,required:true,unique:true,trim:true}, displayName:{type:String,required:true}, passwordHash:{type:String,required:true}, role:{type:String,enum:['admin','manager','staff'],default:'staff'}, isActive:{type:Boolean,default:true} },{timestamps:true});
const catBreeds=['Mèo ta','Mèo Anh lông ngắn','Mèo Anh lông dài','Mèo Ba Tư','Mèo Scottish Fold','Mèo Munchkin','Mèo Bengal','Mèo Ragdoll','Mèo Sphynx','Mèo Xiêm','Maine Coon'];
petSchema.pre('validate',function(next){if(catBreeds.includes(this.breed))this.species='Mèo';next()});
for(const schema of [customerSchema,petSchema,serviceSchema,appointmentSchema,appointmentServiceSchema,paymentSchema,groomingRecordSchema])schema.add(softDeleteFields);
const auditLogSchema=new mongoose.Schema({action:{type:String,enum:['create','update','soft_delete','restore'],required:true},entityType:String,entityId:mongoose.Schema.Types.ObjectId,entityLabel:String,batchId:String,actorId:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},actorName:String,expiresAt:Date,restoredAt:Date,details:String},{timestamps:true});
export const Customer=mongoose.model('Customer',customerSchema); export const Pet=mongoose.model('Pet',petSchema); export const Service=mongoose.model('Service',serviceSchema); export const Appointment=mongoose.model('Appointment',appointmentSchema); export const AppointmentService=mongoose.model('AppointmentService',appointmentServiceSchema); export const Payment=mongoose.model('Payment',paymentSchema); export const GroomingRecord=mongoose.model('GroomingRecord',groomingRecordSchema); export const User=mongoose.model('User',userSchema); export const AuditLog=mongoose.model('AuditLog',auditLogSchema);

const reminderLogSchema=new mongoose.Schema({petId:{type:mongoose.Schema.Types.ObjectId,ref:'Pet',required:true},reminderType:{type:String,enum:['bath','groom'],required:true},dueDate:{type:String,required:true},remindedAt:{type:Date,default:Date.now},remindedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User'}},{timestamps:true});
reminderLogSchema.add(softDeleteFields);
reminderLogSchema.index({petId:1,reminderType:1,dueDate:1},{unique:true});
export const ReminderLog=mongoose.model('ReminderLog',reminderLogSchema);

const SESSION_SECRET=process.env.SESSION_SECRET||'lem-mat-gau-local-secret-change-this';
const hashPassword=password=>crypto.scryptSync(password,'lem-mat-gau',64).toString('hex');
const safeUser=user=>({id:user._id,username:user.username,displayName:user.displayName,role:user.role,isActive:user.isActive});
function createToken(user){const payload=Buffer.from(JSON.stringify({id:user._id.toString(),role:user.role,exp:Date.now()+1000*60*60*12})).toString('base64url');const signature=crypto.createHmac('sha256',SESSION_SECRET).update(payload).digest('base64url');return `${payload}.${signature}`}
const readCookie=(req,name)=>req.headers.cookie?.split(';').map(item=>item.trim()).find(item=>item.startsWith(`${name}=`))?.slice(name.length+1);
async function requireAuth(req,res,next){try{const token=readCookie(req,'lem_mat_session');if(!token)return res.status(401).json({message:'Vui lòng đăng nhập để tiếp tục.'});const [payload,signature]=token.split('.');const expected=crypto.createHmac('sha256',SESSION_SECRET).update(payload).digest('base64url');if(!signature||!crypto.timingSafeEqual(Buffer.from(signature),Buffer.from(expected)))return res.status(401).json({message:'Phiên đăng nhập không hợp lệ.'});const session=JSON.parse(Buffer.from(payload,'base64url').toString());if(session.exp<Date.now())return res.status(401).json({message:'Phiên đăng nhập đã hết hạn.'});const user=await User.findById(session.id);if(!user||!user.isActive)return res.status(401).json({message:'Tài khoản không còn hoạt động.'});req.user=user;next()}catch{return res.status(401).json({message:'Phiên đăng nhập không hợp lệ.'})}}
const allowRoles=(...roles)=>(req,res,next)=>roles.includes(req.user?.role)?next():res.status(403).json({message:'Bạn không có quyền thực hiện thao tác này.'});
const requireAdmin=allowRoles('admin');
const asyncRoute=handler=>(req,res,next)=>Promise.resolve(handler(req,res,next)).catch(next);
const canWriteModel=(user,Model)=>{const staffModels=['Customer','Pet','Appointment','AppointmentService','GroomingRecord'];return staffModels.includes(Model.modelName)?['admin','manager','staff'].includes(user.role):['admin','manager'].includes(user.role)};
const completedWorkSchema=new mongoose.Schema({staffId:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},staffName:{type:String,required:true},serviceId:{type:mongoose.Schema.Types.ObjectId,ref:'Service',required:true},serviceName:{type:String,required:true},amount:{type:Number,required:true,min:0},commissionRate:{type:Number,default:10},commissionAmount:{type:Number,default:0},bathAmount:{type:Number,default:0},groomingAmount:{type:Number,default:0},bathCommission:{type:Number,default:0},groomingCommission:{type:Number,default:0},workDate:{type:Date,required:true},createdBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}},{timestamps:true});
const CompletedWork=mongoose.model('CompletedWork',completedWorkSchema);
const overtimeSchema=new mongoose.Schema({staffId:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},staffName:{type:String,required:true},workDate:{type:Date,required:true},minutes:{type:Number,required:true,min:1},note:String,createdBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}},{timestamps:true});
const Overtime=mongoose.model('Overtime',overtimeSchema);

app.post('/api/auth/login',async(req,res,next)=>{try{const {username,password}=req.body;if(!username||!password)return res.status(400).json({message:'Nhập tên đăng nhập và mật khẩu.'});const user=await User.findOne({username});if(!user||!user.isActive||!crypto.timingSafeEqual(Buffer.from(hashPassword(password),'hex'),Buffer.from(user.passwordHash,'hex')))return res.status(401).json({message:'Tên đăng nhập hoặc mật khẩu không đúng.'});res.cookie('lem_mat_session',createToken(user),{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',maxAge:1000*60*60*12,path:'/'});res.json({user:safeUser(user)})}catch(error){next(error)}});
app.post('/api/auth/logout',(req,res)=>{res.clearCookie('lem_mat_session',{path:'/'});res.status(204).end()});
app.use('/api',requireAuth);
app.get('/api/auth/me',(req,res)=>res.json({user:safeUser(req.user)}));
app.get('/api/staff-options',allowRoles('admin','manager','staff'),async(req,res,next)=>{try{const staff=await User.find({isActive:true,role:{$in:['admin','manager','staff']}}).select('displayName role').sort({displayName:1});res.json(staff.map(user=>({id:user._id,displayName:user.displayName,role:user.role})))}catch(error){next(error)}});
app.get('/api/completed-work',allowRoles('admin','manager','staff'),asyncRoute(async(req,res)=>{const {month}=req.query;const filter={};if(month&&/^\d{4}-\d{2}$/.test(month)){const [year,mon]=month.split('-').map(Number);filter.workDate={$gte:new Date(year,mon-1,1),$lt:new Date(year,mon,1)}}res.json(await CompletedWork.find(filter).sort({workDate:-1,createdAt:-1}).lean())}));
const commissionForService=(name,amount)=>{if(/combo.*(cạo|cắt tỉa)/i.test(name)){const bathAmount=({ '10–15kg':229000,'16–20kg':299000,'20–29kg':349000,'30kg trở lên':399000,'<1kg':89000,'1–3kg':119000,'3–5kg':149000,'5–8kg':169000,'8–12kg':199000 }[name.match(/(10–15kg|16–20kg|20–29kg|30kg trở lên|<1kg|1–3kg|3–5kg|5–8kg|8–12kg)/)?.[0]]||0);const bath=Math.min(amount,bathAmount);const grooming=amount-bath;return {commissionRate:15,bathAmount:bath,groomingAmount:grooming,bathCommission:Math.round(bath*.10),groomingCommission:Math.round(grooming*.15),commissionAmount:Math.round(bath*.10)+Math.round(grooming*.15)}}if(/gói\s*(vip|“?sang xịn mịn)/i.test(name))return {commissionRate:15,bathAmount:0,groomingAmount:amount,bathCommission:0,groomingCommission:Math.round(amount*.15),commissionAmount:Math.round(amount*.15)};const rate=10;return {commissionRate:rate,bathAmount:amount,groomingAmount:0,bathCommission:Math.round(amount*.10),groomingCommission:0,commissionAmount:Math.round(amount*.10)}};
app.post('/api/completed-work',allowRoles('admin','manager','staff'),asyncRoute(async(req,res)=>{const {staffId,serviceId}=req.body;if(!mongoose.isObjectIdOrHexString(staffId)||!mongoose.isObjectIdOrHexString(serviceId))return res.status(400).json({message:'Vui lòng chọn nhân viên và dịch vụ.'});const staff=await User.findOne({_id:staffId,isActive:true});const service=await Service.findOne({_id:serviceId,deletedAt:null});if(!staff||!service)throw Object.assign(new Error('Vui lòng chọn nhân viên và dịch vụ đang hoạt động.'),{status:400});const date=req.user.role==='admin'?new Date(req.body.workDate):new Date();if(Number.isNaN(date.getTime()))throw Object.assign(new Error('Ngày làm không hợp lệ.'),{status:400});const commission=commissionForService(service.serviceName,service.basePrice);const entry=await CompletedWork.create({staffId:staff._id,staffName:staff.displayName,serviceId:service._id,serviceName:service.serviceName,amount:service.basePrice,...commission,workDate:date,createdBy:req.user._id});res.status(201).json(entry)}));
app.patch('/api/completed-work/:id', requireAdmin, asyncRoute(async (req, res) => {
  const entry = await CompletedWork.findById(req.params.id);
  if (!entry) return res.status(404).json({message:'Không tìm thấy lượt công việc.'});
  const {staffId, serviceId, workDate} = req.body;
  if (staffId && staffId !== String(entry.staffId)) {
    const staff = await User.findOne({_id:staffId, isActive:true});
    if (!staff) return res.status(400).json({message:'Nhân viên đã ngừng hoạt động.'});
    entry.staffId = staff._id;
    entry.staffName = staff.displayName;
  }
  if (serviceId && serviceId !== String(entry.serviceId)) {
    const service = await Service.findOne({_id:serviceId, deletedAt:null, isActive:true});
    if (!service) return res.status(400).json({message:'Dịch vụ đã ngừng hoạt động.'});
    Object.assign(entry, {serviceId, serviceName:service.serviceName, amount:service.basePrice},
      commissionForService(service.serviceName, service.basePrice));
  }
  if (workDate !== undefined) {
    const date = new Date(workDate);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(workDate) || isNaN(date.getTime()) || date.toISOString().slice(0,10) !== workDate)
      return res.status(400).json({message:'Ngày hoàn thành không hợp lệ.'});
    entry.workDate = date;
  }
  await entry.save();
  res.json(entry);
}));
app.delete('/api/completed-work/:id',requireAdmin,asyncRoute(async(req,res)=>{const entry=await CompletedWork.findByIdAndDelete(req.params.id);if(!entry)throw Object.assign(new Error('Không tìm thấy lượt công việc.'),{status:404});res.status(204).end()}));
app.get('/api/overtime',allowRoles('admin','manager','staff'),asyncRoute(async(req,res)=>{const filter={};if(req.query.month&&/^\d{4}-\d{2}$/.test(req.query.month)){const [year,mon]=req.query.month.split('-').map(Number);filter.workDate={$gte:new Date(year,mon-1,1),$lt:new Date(year,mon,1)}}if(!['admin','manager'].includes(req.user.role))filter.staffId=req.user._id;res.json(await Overtime.find(filter).sort({workDate:-1,createdAt:-1}))}));
app.post('/api/overtime',allowRoles('admin','manager','staff'),asyncRoute(async(req,res)=>{const {workDate,minutes,note}=req.body;const staffId=req.user.role==='staff'?req.user._id:req.body.staffId;const staff=await User.findOne({_id:staffId,isActive:true});const date=new Date(workDate);if(!staff||Number.isNaN(date.getTime())||!Number.isInteger(Number(minutes))||Number(minutes)<1)throw Object.assign(new Error('Kiểm tra nhân viên, ngày và số phút tăng ca.'),{status:400});if(!['admin','manager'].includes(req.user.role)&&staff.id!==req.user.id)throw Object.assign(new Error('Nhân viên chỉ được ghi tăng ca cho mình.'),{status:403});res.status(201).json(await Overtime.create({staffId:staff._id,staffName:staff.displayName,workDate:date,minutes:Number(minutes),note,createdBy:req.user._id}))}));
app.get('/api/users',requireAdmin,async(req,res,next)=>{try{res.json((await User.find().sort({createdAt:-1})).map(safeUser))}catch(error){next(error)}});
app.post('/api/users',requireAdmin,async(req,res,next)=>{try{const {username,displayName,password,role}=req.body;if(!username||!displayName||!password)return res.status(400).json({message:'Nhập đầy đủ tên đăng nhập, tên hiển thị và mật khẩu.'});if(await User.exists({username}))return res.status(409).json({message:'Tên đăng nhập đã tồn tại.'});const user=await User.create({username,displayName,passwordHash:hashPassword(password),role:role||'staff'});res.status(201).json(safeUser(user))}catch(error){next(error)}});
app.patch('/api/users/:id',requireAdmin,async(req,res,next)=>{try{const body={...req.body};if(body.password){body.passwordHash=hashPassword(body.password);delete body.password}const user=await User.findByIdAndUpdate(req.params.id,body,{new:true,runValidators:true});if(!user)return res.status(404).json({message:'Không tìm thấy tài khoản.'});res.json(safeUser(user))}catch(error){next(error)}});
app.delete('/api/users/:id',requireAdmin,async(req,res,next)=>{try{if(req.user._id.toString()===req.params.id)return res.status(400).json({message:'Bạn không thể xóa chính tài khoản đang đăng nhập.'});const user=await User.findById(req.params.id);if(!user)return res.status(404).json({message:'Không tìm thấy tài khoản.'});if(user.role==='admin'&&await User.countDocuments({role:'admin',isActive:true})<=1)return res.status(400).json({message:'Không thể xóa Admin cuối cùng.'});await User.findByIdAndDelete(req.params.id);res.status(204).end()}catch(error){next(error)}});
app.get('/api/reminder-logs',allowRoles('admin','manager','staff'),async(req,res,next)=>{try{res.json(await ReminderLog.find({deletedAt:null}).sort({remindedAt:-1}))}catch(error){next(error)}});
app.post('/api/reminder-logs',allowRoles('admin','manager','staff'),async(req,res,next)=>{try{const {petId,reminderType,dueDate}=req.body;if(!petId||!reminderType||!dueDate)return res.status(400).json({message:'Thiếu dữ liệu nhắc lịch.'});if(!await Pet.exists({_id:petId,deletedAt:null}))return res.status(400).json({message:'Thú cưng không tồn tại hoặc đã bị xóa.'});const log=await ReminderLog.findOneAndUpdate({petId,reminderType,dueDate},{$set:{remindedAt:new Date(),remindedBy:req.user._id,deletedAt:null,deletedBy:null,deletionBatch:null}},{new:true,upsert:true,setDefaultsOnInsert:true});res.json(log)}catch(error){next(error)}});
app.delete('/api/reminder-logs',allowRoles('admin','manager','staff'),async(req,res,next)=>{try{const {petId,reminderType,dueDate}=req.body;const deleted=await ReminderLog.findOneAndUpdate({petId,reminderType,dueDate,deletedAt:null},{$set:{deletedAt:new Date(),deletedBy:req.user._id,deletionBatch:`reminder-${crypto.randomUUID()}`}},{new:true});if(!deleted)return res.status(404).json({message:'Không tìm thấy trạng thái nhắc.'});res.status(204).end()}catch(error){next(error)}});
async function validateRelations(Model,payload){
  const notFound=message=>Object.assign(new Error(message),{status:400});
  if(Model.modelName==='Pet'&&payload.customerId&&!await Customer.exists({_id:payload.customerId,deletedAt:null}))throw notFound('Chủ thú cưng không tồn tại hoặc đã bị xóa.');
  if(Model.modelName==='Appointment'){
    const [customer,pet]=await Promise.all([Customer.exists({_id:payload.customerId,deletedAt:null}),Pet.findOne({_id:payload.petId,deletedAt:null}).select('customerId')]);
    if(!customer||!pet)throw notFound('Khách hàng hoặc thú cưng không tồn tại.');
    if(pet.customerId.toString()!==payload.customerId.toString())throw notFound('Thú cưng này không thuộc khách hàng đã chọn.');
  }
  if(Model.modelName==='AppointmentService'){
    const [appointment,service]=await Promise.all([Appointment.exists({_id:payload.appointmentId,deletedAt:null}),Service.exists({_id:payload.serviceId,deletedAt:null})]);
    if(!appointment||!service)throw notFound('Lịch hẹn hoặc dịch vụ không tồn tại.');
  }
  if(Model.modelName==='Payment'&&!await Appointment.exists({_id:payload.appointmentId,deletedAt:null}))throw notFound('Lịch hẹn thanh toán không tồn tại.');
  if(Model.modelName==='GroomingRecord'){
    const pet=await Pet.exists({_id:payload.petId,deletedAt:null});if(!pet)throw notFound('Thú cưng không tồn tại.');
    if(payload.appointmentId){const appointment=await Appointment.findOne({_id:payload.appointmentId,deletedAt:null}).select('petId');if(!appointment||appointment.petId.toString()!==payload.petId.toString())throw notFound('Lịch hẹn không thuộc thú cưng này.');}
  }
}
async function validateDuplicates(Model,payload,id){const excluded=id?{_id:{$ne:id}}:{};const exists=async query=>Boolean(await Model.exists({...query,...excluded}));if(Model.modelName==='Customer'){if(payload.fullName&&await exists({fullName:payload.fullName}))throw Object.assign(new Error('Tên khách hàng đã tồn tại. Vui lòng kiểm tra lại.'),{status:409});if(payload.email&&await exists({email:payload.email}))throw Object.assign(new Error('Email này đã được sử dụng.'),{status:409});if(payload.phone&&await exists({phone:payload.phone}))throw Object.assign(new Error('Số điện thoại này đã được sử dụng.'),{status:409})}if(Model.modelName==='Pet'&&payload.petName&&payload.customerId&&await exists({petName:payload.petName,customerId:payload.customerId}))throw Object.assign(new Error('Khách hàng này đã có thú cưng trùng tên.'),{status:409});if(Model.modelName==='Appointment'&&payload.petId&&payload.appointmentDate&&payload.startTime&&await exists({petId:payload.petId,appointmentDate:payload.appointmentDate,startTime:payload.startTime}))throw Object.assign(new Error('Thú cưng này đã có lịch hẹn vào khung giờ đã chọn.'),{status:409});}
async function deleteAppointmentRelated(appointmentIds){if(!appointmentIds.length)return;await Promise.all([AppointmentService.deleteMany({appointmentId:{$in:appointmentIds}}),Payment.deleteMany({appointmentId:{$in:appointmentIds}}),GroomingRecord.deleteMany({appointmentId:{$in:appointmentIds}})]);}
async function deletePetRelated(petIds){if(!petIds.length)return;const appointments=await Appointment.find({petId:{$in:petIds}}).select('_id');await deleteAppointmentRelated(appointments.map(item=>item._id));await GroomingRecord.deleteMany({petId:{$in:petIds}});await Appointment.deleteMany({petId:{$in:petIds}});}
const activeOnly={deletedAt:null};
const softDeleteModels=[Customer,Pet,Service,Appointment,AppointmentService,Payment,GroomingRecord,ReminderLog];
const entityLabel=(Model,item)=>Model.modelName==='Customer'?item.fullName:Model.modelName==='Pet'?item.petName:Model.modelName==='Appointment'?`Lịch hẹn ${item.startTime||''}`:Model.modelName==='Service'?item.serviceName:Model.modelName;
const writeAudit=(user,action,Model,item,extra={})=>AuditLog.create({action,entityType:Model.modelName,entityId:item?._id,entityLabel:entityLabel(Model,item||{}),actorId:user._id,actorName:user.displayName,batchId:extra.batchId,expiresAt:extra.expiresAt,details:extra.details});
async function softDelete(Model,id,user){
  const item=await Model.findOne({_id:id,...activeOnly});if(!item)throw Object.assign(new Error('Không tìm thấy dữ liệu cần xóa.'),{status:404});
  const batchId=crypto.randomUUID(),deletedAt=new Date(),expiresAt=new Date(deletedAt.getTime()+SOFT_DELETE_DAYS*86400000);
  const groups=[[Model,[id]]],add=(Target,ids)=>{if(ids.length)groups.push([Target,ids])};
  if(Model.modelName==='Customer'){const petIds=(await Pet.find({customerId:id,...activeOnly}).select('_id')).map(x=>x._id);const appointmentIds=(await Appointment.find({$or:[{customerId:id},{petId:{$in:petIds}}],...activeOnly}).select('_id')).map(x=>x._id);add(Pet,petIds);add(Appointment,appointmentIds);add(AppointmentService,(await AppointmentService.find({appointmentId:{$in:appointmentIds},...activeOnly}).select('_id')).map(x=>x._id));add(Payment,(await Payment.find({appointmentId:{$in:appointmentIds},...activeOnly}).select('_id')).map(x=>x._id));add(GroomingRecord,(await GroomingRecord.find({$or:[{appointmentId:{$in:appointmentIds}},{petId:{$in:petIds}}],...activeOnly}).select('_id')).map(x=>x._id));add(ReminderLog,(await ReminderLog.find({petId:{$in:petIds},...activeOnly}).select('_id')).map(x=>x._id));}
  if(Model.modelName==='Pet'){const appointmentIds=(await Appointment.find({petId:id,...activeOnly}).select('_id')).map(x=>x._id);add(Appointment,appointmentIds);add(AppointmentService,(await AppointmentService.find({appointmentId:{$in:appointmentIds},...activeOnly}).select('_id')).map(x=>x._id));add(Payment,(await Payment.find({appointmentId:{$in:appointmentIds},...activeOnly}).select('_id')).map(x=>x._id));add(GroomingRecord,(await GroomingRecord.find({$or:[{appointmentId:{$in:appointmentIds}},{petId:id}],...activeOnly}).select('_id')).map(x=>x._id));add(ReminderLog,(await ReminderLog.find({petId:id,...activeOnly}).select('_id')).map(x=>x._id));}
  if(Model.modelName==='Appointment'){add(AppointmentService,(await AppointmentService.find({appointmentId:id,...activeOnly}).select('_id')).map(x=>x._id));add(Payment,(await Payment.find({appointmentId:id,...activeOnly}).select('_id')).map(x=>x._id));add(GroomingRecord,(await GroomingRecord.find({appointmentId:id,...activeOnly}).select('_id')).map(x=>x._id));}
  if(Model.modelName==='Service'){add(AppointmentService,(await AppointmentService.find({serviceId:id,...activeOnly}).select('_id')).map(x=>x._id));}
  await Promise.all(groups.map(([Target,ids])=>Target.updateMany({_id:{$in:ids},...activeOnly},{$set:{deletedAt,deletedBy:user._id,deletionBatch:batchId}})));
  await writeAudit(user,'soft_delete',Model,item,{batchId,expiresAt,details:`Giữ trong thùng rác ${SOFT_DELETE_DAYS} ngày.`});return {batchId,expiresAt};
}
function crud(pathName, Model) {
  app.get(`/api/${pathName}`, allowRoles('admin','manager','staff'), asyncRoute(async (req, res) => {
    res.json(await Model.find(activeOnly).sort({ createdAt: -1 }));
  }));
  app.post(`/api/${pathName}`, asyncRoute(async (req, res) => {
    if(!canWriteModel(req.user,Model))return res.status(403).json({message:'Bạn không có quyền thêm dữ liệu này.'});
    await validateRelations(Model,req.body);await validateDuplicates(Model, req.body);
    const created=await Model.create(req.body);await writeAudit(req.user,'create',Model,created);res.status(201).json(created);
  }));
  app.patch(`/api/${pathName}/:id`, asyncRoute(async (req, res) => {
    if(!canWriteModel(req.user,Model))return res.status(403).json({message:'Bạn không có quyền cập nhật dữ liệu này.'});
    const current = await Model.findOne({_id:req.params.id,...activeOnly});
    if (!current) throw Object.assign(new Error('Không tìm thấy dữ liệu cần cập nhật.'), { status: 404 });
    const merged={...current.toObject(),...req.body};await validateRelations(Model,merged);await validateDuplicates(Model,merged,req.params.id);
    const updated = await Model.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    await writeAudit(req.user,'update',Model,updated);res.json(updated);
  }));
  app.delete(`/api/${pathName}/:id`, asyncRoute(async (req, res) => {
    if(req.user.role!=='admin')return res.status(403).json({message:'Chỉ Admin được phép xóa dữ liệu.'});
    const softDeleted=await softDelete(Model,req.params.id,req.user);
    return res.status(202).json(softDeleted);
    if(Model.modelName==='Customer'){const pets=await Pet.find({customerId:req.params.id}).select('_id');await deletePetRelated(pets.map(item=>item._id));await Pet.deleteMany({customerId:req.params.id});}
    if(Model.modelName==='Pet')await deletePetRelated([req.params.id]);
    if(Model.modelName==='Appointment')await deleteAppointmentRelated([req.params.id]);
    const deleted = await Model.findByIdAndDelete(req.params.id);
    if (!deleted) throw Object.assign(new Error('Không tìm thấy dữ liệu cần xóa.'), { status: 404 });
    res.status(204).end();
  }));
}
crud('customers',Customer); crud('pets',Pet); crud('services',Service); crud('appointments',Appointment); crud('appointment-services',AppointmentService); crud('payments',Payment); crud('grooming-records',GroomingRecord);
app.get('/api/dashboard',allowRoles('admin','manager','staff'),asyncRoute(async(req,res)=>{const [customers,pets,services,appointments,payments,groomingRecords]=await Promise.all([Customer.find(activeOnly),Pet.find(activeOnly).populate({path:'customerId',match:activeOnly}),Service.find(activeOnly),Appointment.find(activeOnly).populate([{path:'customerId',match:activeOnly},{path:'petId',match:activeOnly}]),Payment.find(activeOnly).populate({path:'appointmentId',match:activeOnly,populate:[{path:'customerId',match:activeOnly},{path:'petId',match:activeOnly}]}),GroomingRecord.find(activeOnly).populate([{path:'petId',match:activeOnly},{path:'appointmentId',match:activeOnly}])]);const details=await AppointmentService.find(activeOnly).populate({path:'serviceId',match:activeOnly});const history=groomingRecords.map(record=>{const data=record.toObject();return {...data,appointmentId:data.appointmentId||{appointmentDate:data.serviceDate}}});res.json({customers,pets,services,appointments:appointments.filter(x=>x.customerId&&x.petId),payments,appointmentServices:details,groomingRecords:history})}));
app.get('/api/audit-logs',requireAdmin,asyncRoute(async(req,res)=>res.json(await AuditLog.find().sort({createdAt:-1}).limit(100))));
app.get('/api/deleted-items',requireAdmin,asyncRoute(async(req,res)=>res.json(await AuditLog.find({action:'soft_delete',restoredAt:null,expiresAt:{$gt:new Date()}}).sort({createdAt:-1}))));
app.post('/api/deleted-items/:batchId/restore',requireAdmin,asyncRoute(async(req,res)=>{const log=await AuditLog.findOne({action:'soft_delete',batchId:req.params.batchId,restoredAt:null,expiresAt:{$gt:new Date()}});if(!log)throw Object.assign(new Error('Mục này đã hết thời gian khôi phục hoặc đã được khôi phục.'),{status:410});await Promise.all(softDeleteModels.map(Model=>Model.updateMany({deletionBatch:req.params.batchId,deletedAt:{$ne:null}},{$set:{deletedAt:null,deletedBy:null,deletionBatch:null}})));log.restoredAt=new Date();await log.save();await AuditLog.create({action:'restore',entityType:log.entityType,entityId:log.entityId,entityLabel:log.entityLabel,actorId:req.user._id,actorName:req.user.displayName,batchId:log.batchId,details:'Khôi phục từ thùng rác.'});res.json({message:'Đã khôi phục dữ liệu.'})}));
app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'index.html')));
app.use((err,req,res,next)=>{console.error(err);if(err?.code===11000)return res.status(409).json({message:'Dữ liệu đã tồn tại. Vui lòng kiểm tra lại.'});if(err?.name==='ValidationError')return res.status(400).json({message:Object.values(err.errors).map(item=>item.message).join(' ')});res.status(err.status||500).json({message:err.message||'Máy chủ gặp lỗi khi xử lý dữ liệu. Vui lòng thử lại.'})});

async function seedDatabase(){
  if(await Customer.countDocuments()) return;
  const customers=await Customer.insertMany([{fullName:'Minh Anh',phone:'090 123 4567',loyaltyPoints:320},{fullName:'Thu Hà',phone:'098 456 8921',loyaltyPoints:180},{fullName:'Quang Huy',phone:'091 778 3355',loyaltyPoints:95},{fullName:'Mai Phương',phone:'093 246 9138',loyaltyPoints:460}]);
  const pets=await Pet.insertMany([{customerId:customers[0]._id,petName:'Mochi',breed:'Poodle',gender:'Cái',weight:4.2,size:'Nhỏ',behaviorNote:'Sợ máy sấy, cần làm nhẹ nhàng'},{customerId:customers[1]._id,petName:'Luna',breed:'Pomeranian',gender:'Cái',weight:3.8,size:'Nhỏ',healthConditions:'Da nhạy cảm, dùng sữa tắm dịu nhẹ'},{customerId:customers[2]._id,petName:'Corgi',breed:'Pembroke Corgi',gender:'Đực',weight:11,size:'Vừa',behaviorNote:'Hiền, nhiều lông rụng'},{customerId:customers[3]._id,petName:'Bơ',breed:'Golden Retriever',gender:'Đực',weight:25,size:'Lớn',behaviorNote:'Dễ hợp tác, thích bánh thưởng'}]);
  const services=await Service.insertMany([
    ...[['Cơ bản',129000],['VIP',299000],['Sang xịn mịn',349000],['Cạo lông máu & tắm rửa',99000]].map(([name,price])=>({serviceName:`Gói ${name} (dưới 8kg)`,description:'Gói combo dành cho boss theo bảng giá.',petSize:'Dưới 8kg',species:'Chó',basePrice:price,estimatedDuration:90})),
    ...[['Combo tắm vệ sinh','<1kg',89000],['Combo tắm vệ sinh','1–3kg',119000],['Combo tắm vệ sinh','3–5kg',149000],['Combo tắm vệ sinh','5–8kg',169000],['Combo tắm vệ sinh','8–12kg',199000],['Combo tắm & cạo lông','<1kg',149000],['Combo tắm & cạo lông','1–3kg',219000],['Combo tắm & cạo lông','3–5kg',259000],['Combo tắm & cạo lông','5–8kg',299000],['Combo tắm & cạo lông','8–12kg',349000]].map(([name,size,price])=>({serviceName:`${name} – ${size}`,description:'Dành cho hoàng thượng theo bảng giá.',petSize:size,species:'Mèo',basePrice:price,estimatedDuration:90})),
    ...[['Combo tắm vệ sinh','10–15kg',229000],['Combo tắm vệ sinh','16–20kg',299000],['Combo tắm vệ sinh','20–29kg',349000],['Combo tắm vệ sinh','30kg trở lên',399000],['Combo tắm & cạo lông','10–15kg',349000],['Combo tắm & cạo lông','16–20kg',399000],['Combo tắm & cạo lông','20–29kg',449000],['Combo tắm & cạo lông','30kg trở lên',499000],['Combo tắm & cắt tỉa lông theo yêu cầu','10–15kg',399000],['Combo tắm & cắt tỉa lông theo yêu cầu','16–20kg',449000],['Combo tắm & cắt tỉa lông theo yêu cầu','20–29kg',499000],['Combo tắm & cắt tỉa lông theo yêu cầu','30kg trở lên',549000]].map(([name,size,price])=>({serviceName:`${name} – ${size}`,description:'Dành cho boss theo bảng giá.',petSize:size,species:'Chó',basePrice:price,estimatedDuration:120}))
  ]);
  const today=new Date(); const appts=await Appointment.insertMany([{customerId:customers[0]._id,petId:pets[0]._id,appointmentDate:today,startTime:'09:00',endTime:'10:30',staffName:'Hương',status:'confirmed'},{customerId:customers[1]._id,petId:pets[1]._id,appointmentDate:today,startTime:'10:30',endTime:'11:30',staffName:'Lan',status:'in-progress'},{customerId:customers[2]._id,petId:pets[2]._id,appointmentDate:today,startTime:'13:30',endTime:'14:30',staffName:'Hương',status:'pending'},{customerId:customers[3]._id,petId:pets[3]._id,appointmentDate:today,startTime:'15:00',endTime:'16:30',staffName:'Lan',status:'confirmed'}]);
  await AppointmentService.insertMany([{appointmentId:appts[0]._id,serviceId:services[0]._id,price:150000},{appointmentId:appts[0]._id,serviceId:services[1]._id,price:280000},{appointmentId:appts[1]._id,serviceId:services[4]._id,price:220000},{appointmentId:appts[2]._id,serviceId:services[0]._id,price:150000},{appointmentId:appts[2]._id,serviceId:services[3]._id,price:40000}]);
  await Payment.insertMany([{appointmentId:appts[0]._id,subtotal:430000,totalAmount:430000,paymentMethod:'Chuyển khoản',paymentStatus:'paid',paidAt:today,transactionCode:'TT-240801'},{appointmentId:appts[1]._id,subtotal:220000,totalAmount:220000,paymentMethod:'Tiền mặt',paymentStatus:'paid',paidAt:today,transactionCode:'TT-240798'}]);
}
async function syncPriceList(){
  const entries=[
    ...[['Gói Cơ bản (dưới 8kg)',129000],['Gói VIP (dưới 8kg)',299000],['Gói “Sang xịn mịn” (dưới 8kg)',349000],['Gói Cạo lông máu & tắm rửa',99000]].map(([serviceName,basePrice])=>({serviceName,basePrice,species:'Chó',petSize:'Dưới 8kg'})),
    ...[['Combo tắm vệ sinh','<1kg',89000],['Combo tắm vệ sinh','1–3kg',119000],['Combo tắm vệ sinh','3–5kg',149000],['Combo tắm vệ sinh','5–8kg',169000],['Combo tắm vệ sinh','8–12kg',199000],['Combo tắm & cạo lông','<1kg',149000],['Combo tắm & cạo lông','1–3kg',219000],['Combo tắm & cạo lông','3–5kg',259000],['Combo tắm & cạo lông','5–8kg',299000],['Combo tắm & cạo lông','8–12kg',349000]].map(([name,size,basePrice])=>({serviceName:`${name} – ${size}`,basePrice,species:'Mèo',petSize:size})),
    ...[['Combo tắm vệ sinh','10–15kg',229000],['Combo tắm vệ sinh','16–20kg',299000],['Combo tắm vệ sinh','20–29kg',349000],['Combo tắm vệ sinh','30kg trở lên',399000],['Combo tắm & cạo lông','10–15kg',349000],['Combo tắm & cạo lông','16–20kg',399000],['Combo tắm & cạo lông','20–29kg',449000],['Combo tắm & cạo lông','30kg trở lên',499000],['Combo tắm & cắt tỉa lông theo yêu cầu','10–15kg',399000],['Combo tắm & cắt tỉa lông theo yêu cầu','16–20kg',449000],['Combo tắm & cắt tỉa lông theo yêu cầu','20–29kg',499000],['Combo tắm & cắt tỉa lông theo yêu cầu','30kg trở lên',549000]].map(([name,size,basePrice])=>({serviceName:`${name} – ${size}`,basePrice,species:'Chó',petSize:size}))
  ];
  for(const item of entries) await Service.findOneAndUpdate({serviceName:item.serviceName},{$set:{...item,isActive:true},$setOnInsert:{estimatedDuration:90}},{upsert:true,new:true,setDefaultsOnInsert:true});
  await Service.updateMany({serviceName:/^(Cạo lông|Cắt tỉa|Tắm & vệ sinh|Tắm & sấy|Cắt tỉa toàn thân|Vệ sinh tai & cắt móng|Tắm trị liệu da)$/},{$set:{isActive:false}});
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
async function resetAndSeedThreeSamples(){
  await Promise.all([Customer.deleteMany({}),Pet.deleteMany({}),Service.deleteMany({}),Appointment.deleteMany({}),AppointmentService.deleteMany({}),Payment.deleteMany({}),GroomingRecord.deleteMany({})]);
  const services=await Service.insertMany([{serviceName:'Tắm & sấy',description:'Tắm làm sạch và sấy khô',basePrice:180000,estimatedDuration:60},{serviceName:'Cắt tỉa toàn thân',description:'Tạo kiểu theo yêu cầu',basePrice:300000,estimatedDuration:90},{serviceName:'Tắm trị liệu',description:'Chăm sóc da và lông nhạy cảm',basePrice:250000,estimatedDuration:75}]);
  const customers=await Customer.insertMany([{fullName:'Nguyễn Minh Anh',phone:'0901234567',email:'minhanh@example.com',address:'Quận 7, TP.HCM',customerNote:'Khách quen, ưu tiên lịch sáng'},{fullName:'Trần Thu Hà',phone:'0984568921',email:'thuha@example.com',address:'Quận Bình Thạnh, TP.HCM',customerNote:'Liên hệ trước qua điện thoại'},{fullName:'Lê Quang Huy',phone:'0917783355',email:'quanghuy@example.com',address:'Quận 3, TP.HCM',customerNote:'Khách mới'}]);
  const pets=await Pet.insertMany([{customerId:customers[0]._id,petName:'Mochi',species:'Chó',breed:'Poodle',gender:'Cái',weight:4.2,size:'Nhỏ',healthConditions:'Da nhạy cảm nhẹ, không có bệnh nền',coatCondition:'Lông xoăn, cần gỡ rối vùng tai',behaviorNote:'Sợ máy sấy, cần nghỉ giữa chừng'},{customerId:customers[1]._id,petName:'Luna',species:'Chó',breed:'Pomeranian',gender:'Cái',weight:3.8,size:'Nhỏ',healthConditions:'Da khô nhẹ, dùng sữa tắm dịu nhẹ',coatCondition:'Lông dài, rụng theo mùa',behaviorNote:'Hiền, hơi lo lắng khi nghe tiếng nước'},{customerId:customers[2]._id,petName:'Corgi',species:'Chó',breed:'Pembroke Corgi',gender:'Đực',weight:11,size:'Vừa',healthConditions:'Khỏe mạnh',coatCondition:'Rụng lông nhiều vùng lưng',behaviorNote:'Năng động, hợp tác tốt'}]);
  const dates=[new Date('2026-07-10'),new Date('2026-07-18'),new Date('2026-07-25')];
  const appointments=await Appointment.insertMany(pets.map((pet,index)=>({customerId:customers[index]._id,petId:pet._id,appointmentDate:dates[index],startTime:['09:00','10:30','14:00'][index],endTime:['10:00','11:45','15:15'][index],staffName:['Lan','Hương','Lan'][index],status:'completed'})));
  await AppointmentService.insertMany(appointments.map((appointment,index)=>({appointmentId:appointment._id,serviceId:services[index]._id,price:services[index].basePrice})));
  await GroomingRecord.insertMany(appointments.map((appointment,index)=>({appointmentId:appointment._id,petId:pets[index]._id,serviceDate:dates[index],staffName:appointment.staffName,servicesPerformed:services[index].serviceName,healthConditions:pets[index].healthConditions,coatCondition:pets[index].coatCondition,behaviorNote:pets[index].behaviorNote,recommendation:['Chải lông hằng ngày và quay lại sau 4 tuần','Dưỡng ẩm lông 2–3 lần/tuần','Chải lông vùng lưng mỗi ngày'][index]})));
  await Payment.insertMany(appointments.map((appointment,index)=>({appointmentId:appointment._id,subtotal:services[index].basePrice,totalAmount:services[index].basePrice,paymentMethod:index===1?'Chuyển khoản':'Tiền mặt',paymentStatus:'paid',paidAt:dates[index],transactionCode:`SAMPLE-00${index+1}`})));
}
async function seedAdmin(){if(await User.exists({username:'duong200209'}))return;await User.create({username:'duong200209',displayName:'Dương - Admin',passwordHash:hashPassword(process.env.ADMIN_PASSWORD||'LemMatGau@2026'),role:'admin'})}
if (!hosted) mongoose.connect(process.env.MONGODB_URI||'mongodb://127.0.0.1:27017/lem_mat_pet').then(async()=>{await seedAdmin();if(process.env.RESET_SAMPLE_DATA==='true'){await resetAndSeedThreeSamples();console.log('Database reset with 3 detailed samples.');await mongoose.disconnect();return;}await seedDatabase();await seedHistoryRecords();await syncPriceList();if(process.env.SEED_DEMO_DATA==='true'){await seedPaginationDemoData();await renameDemoData();await seedMultiPetTestData()}app.listen(process.env.PORT||3000,()=>console.log('Lem Mật Gấu running at http://localhost:3000'))}).catch(err=>{console.error('MongoDB connection failed:',err.message);process.exit(1)});
