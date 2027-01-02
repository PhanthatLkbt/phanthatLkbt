/* กติกาทั้ง 4 เกม ใช้ร่วมกันทั้งเซิร์ฟเวอร์และโหมดลองกดกับบอท
   สำคัญ: ความลับอยู่ใน room เท่านั้น แต่ละคนได้เห็นเฉพาะที่ view() ส่งให้ */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Nianpa = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const GAMES = {
    wolf: { n: 'หมาป่า', min: 6, steps: ['ดูบท', 'กลางคืน', 'คุยกัน', 'โหวต'] },
    spy: { n: 'สายลับ', min: 4, steps: ['ดูบท', 'ถามตอบ', 'คุยกัน', 'โหวต'] },
    word: { n: 'Insider', min: 4, steps: ['ดูบท', 'ถามหาคำ', 'โหวต'] },
    duck: { n: 'ใครเนียน', min: 4, steps: ['ดูคำ', 'ใบ้คำ', 'คุยกัน', 'โหวต'] },
    bomb: { n: 'ระเบิดเวลา', min: 2, steps: ['ลูกที่ 1', 'ลูกที่ 2', 'ลูกที่ 3'] },
    taboo: { n: 'คำต้องห้าม', min: 2, steps: ['เตรียมตัว', 'ใบ้คำ', 'สรุป'] },
    dice: { n: 'เต๋าโกหก', min: 2, max: 8, steps: ['คุยโว', 'เปิดเต๋า'] },
    poker: { n: 'ไพ่ใบเดียว', min: 2, steps: ['สู้หรือหมอบ', 'เปิดไพ่'] },
  };
  const MAX = 20;
  const BOMBS = 3, FUSE = [20, 60]; // ระเบิดเวลา: เกมละกี่ลูก และสุ่มบึ้มในกี่วินาที
  const ROUNDS = { duck: 2, spy: 2 }; // พูดคนละกี่รอบ
  const TIMES = [2, 3, 4, 5, 7, 10]; // เวลาถามของเกม Insider (นาที) ให้หัวห้องเลือก

  /* ---------- คลังโจทย์ เพิ่มหรือแก้ได้เลย ---------- */
  const PAIRS = 'หมูกระทะ/ชาบู|ชานมไข่มุก/กาแฟเย็น|ส้มตำ/ยำวุ้นเส้น|ข้าวมันไก่/ข้าวขาหมู|ผัดไทย/ผัดซีอิ๊ว|ทะเล/น้ำตก|รถไฟฟ้า/รถเมล์|มอเตอร์ไซค์/จักรยาน|หมา/แมว|วันเกิด/วันปีใหม่|งานแต่ง/งานบวช|คาราโอเกะ/คอนเสิร์ต|โรงหนัง/โรงละคร|ฟุตบอล/บาสเกตบอล|แบดมินตัน/ปิงปอง|หมอนข้าง/ตุ๊กตา|แชมพู/สบู่|แปรงสีฟัน/หวี|ร่ม/เสื้อกันฝน|ทุเรียน/ขนุน|แตงโม/มะพร้าว|กล้วย/มะม่วง|ไอติม/น้ำแข็งไส|โดนัท/เค้ก|พิซซ่า/แฮมเบอร์เกอร์|ร้านสะดวกซื้อ/ตลาดนัด|ครู/โค้ช|หมอ/พยาบาล|ตำรวจ/ทหาร|แฟนเก่า/เพื่อนสนิท|หัวหน้า/แม่|ลอตเตอรี่/บิงโก|ผี/ซอมบี้|ยุง/แมลงสาบ|จิ้งจก/ตุ๊กแก|ช้าง/ฮิปโป|สงกรานต์/ลอยกระทง|รองเท้าแตะ/รองเท้าผ้าใบ|กางเกงยีนส์/กางเกงวอร์ม|แว่นตา/หมวก|นาฬิกาข้อมือ/แหวน|พัดลม/แอร์|ตู้เย็น/กระติกน้ำแข็ง|ไมโครเวฟ/หม้อทอดไร้น้ำมัน|บะหมี่กึ่งสำเร็จรูป/โจ๊ก|เซลฟี่/รูปติดบัตร|นวดไทย/ตัดผม|ฟิตเนส/โยคะ|แคมป์ปิ้ง/ปิกนิก|เครื่องบิน/เรือสำราญ'.split('|').map(s => s.split('/'));
  const PLACES = 'วัด|โรงพยาบาล|สนามบิน|โรงหนัง|ร้านหมูกระทะ|ตลาดนัด|ชายหาด|สวนสัตว์|ร้านตัดผม|ฟิตเนส|โรงเรียน|สถานีตำรวจ|ร้านคาราโอเกะ|งานแต่งงาน|สวนสนุก|ห้องสมุด|ร้านซักผ้า|ปั๊มน้ำมัน|โรงแรม|รถไฟฟ้า|ร้านสะดวกซื้อ|ธนาคาร|คลินิกหมอฟัน|สระว่ายน้ำ|งานวัด|ห้องประชุม|โรงงาน|ลานแคมป์ปิ้ง|ร้านกาแฟ|คอนเสิร์ต|เรือด่วน|สนามฟุตบอล'.split('|');
  const WORDS = {
    easy: {
      'ของกิน': 'ชานมไข่มุก หมูกระทะ ข้าวมันไก่ ข้าวเหนียวมะม่วง ส้มตำไทย โรตีสายไหม กะเพราไข่ดาว แตงโมปั่น พิซซ่า โดนัท ทุเรียน ขนมครก ไอศกรีม ซาลาเปา ปาท่องโก๋ ก๋วยเตี๋ยวเรือ',
      'สัตว์': 'แมงกะพรุน ตัวนาก ปลาดาว จระเข้ กระต่าย แมวน้ำ ค้างคาว จิงโจ้ ช้าง มดแดง แพนด้า หิ่งห้อย นกฮูก ยีราฟ นกเพนกวิน ฉลาม',
      'ของใช้': 'แว่นกันแดด กรรไกรตัดเล็บ พาวเวอร์แบงก์ ร่ม หม้อทอดไร้น้ำมัน สายชาร์จ หมอนข้าง เตารีด แปรงสีฟัน กระจก กระเป๋าสตางค์ ไม้เซลฟี่ กุญแจรถ หูฟัง ลิปสติก ไม้แขวนเสื้อ',
      'อาชีพ': 'นักบิน หมอฟัน นักดับเพลิง บาริสต้า ช่างภาพ ครูสอนว่ายน้ำ ตำรวจจราจร นักมายากล ชาวประมง นักมวย เชฟ หมอดู นักข่าว ผู้กำกับหนัง ยูทูบเบอร์ สัตวแพทย์',
      'กิจกรรม': 'ตกปลา เล่นสงกรานต์ เต้นแอโรบิก ร้องคาราโอเกะ ลอยกระทง ดูดวง สอบใบขับขี่ ตั้งแคมป์ ปีนเขา ทำบุญ ตีกลอง รีดผ้า ปั่นจักรยาน ช็อปปิ้ง ดูดาว วาดรูป',
      'สถานที่': 'โรงพยาบาล ร้านหมูกระทะ ห้างสรรพสินค้า สนามบิน ตลาดน้ำ ทะเลทราย ปั๊มน้ำมัน อุทยานแห่งชาติ งานวัด โรงหนัง ร้านตัดผม สวนสัตว์ โรงเรียน น้ำตก สถานีตำรวจ สนามเด็กเล่น',
      'ผักผลไม้': 'กล้วย สับปะรด มะม่วง ส้ม แตงโม มะพร้าว ลำไย เงาะ แอปเปิล องุ่น ฝรั่ง แตงกวา ฟักทอง พริก แครอต มะเขือเทศ',
      'ธรรมชาติ': 'ภูเขา ทะเล แม่น้ำ สายรุ้ง ฝน หิมะ ดวงจันทร์ ดาวตก ดวงอาทิตย์ เมฆ ลมพายุ ฟ้าผ่า ภูเขาไฟ ถ้ำ ทราย ต้นไม้',
      'การเดินทาง': 'รถไฟ รถเมล์ เรือใบ เครื่องบิน รถตุ๊กตุ๊ก เฮลิคอปเตอร์ แท็กซี่ จักรยาน มอเตอร์ไซค์ รถพยาบาล เรือดำน้ำ รถไถ จรวด รถดับเพลิง รถไฟฟ้า รถบรรทุก',
      'กีฬา': 'ฟุตบอล แบดมินตัน ว่ายน้ำ บาสเกตบอล วอลเลย์บอล มวยไทย วิ่งแข่ง เทนนิส ปิงปอง กอล์ฟ โบว์ลิ่ง สเกตบอร์ด ยิงธนู ฟันดาบ ตะกร้อ ยกน้ำหนัก',
      'ร่างกาย': 'จมูก หัวใจ ฟัน ตา หู คิ้ว ผม ลิ้น เข่า เท้า นิ้วมือ สะดือ ไหล่ ปาก หลัง สมอง',
      'ดนตรีและการแสดง': 'กีตาร์ เปียโน กลอง ขลุ่ย ไวโอลิน ไมโครโฟน คอนเสิร์ต ละครเวที ภาพยนตร์ การ์ตูน ลิเก ระนาด ขิม ละครสัตว์ หุ่นกระบอก ลำโพง',
      'เทคโนโลยี': 'โทรศัพท์มือถือ คอมพิวเตอร์ โทรทัศน์ กล้องถ่ายรูป นาฬิกาปลุก คีย์บอร์ด เมาส์ แท็บเล็ต หุ่นยนต์ เครื่องพิมพ์ รีโมต เครื่องคิดเลข โดรน ตู้เอทีเอ็ม แฟลชไดรฟ์ โน้ตบุ๊ก',
      'ห้องครัว': 'หม้อหุงข้าว เตาแก๊ส กระทะ ช้อน ส้อม มีด จาน ตะเกียบ ตู้เย็น ไมโครเวฟ เขียง แก้วน้ำ กาต้มน้ำ ครก ทัพพี เครื่องปั่น',
      'บ้านและที่พัก': 'เตียงนอน มุ้ง ผ้าห่ม ตู้เสื้อผ้า พัดลม เก้าอี้ โซฟา โต๊ะกินข้าว ประตู หน้าต่าง หลังคา บันได ฝักบัว อ่างอาบน้ำ เครื่องซักผ้า หลอดไฟ',
      'ความรู้สึกและอาการ': 'ดีใจ เสียใจ โกรธ กลัว หิว ง่วงนอน เขิน อิจฉา เหงา คิดถึง ตื่นเต้น เบื่อ ปวดหัว จาม หัวเราะ ร้องไห้'
    },
    hard: {
      'ของกิน': 'ข้าวแช่ เมี่ยงคำ ข้าวยำ ไข่เยี่ยวม้า หมูสะเต๊ะ ทองม้วน กุ้งแช่น้ำปลา เต้าฮวย น้ำพริกลงเรือ ไข่ลูกเขย ขนมถ้วยฟู ลูกชุบ แกงเลียง บัวลอยไข่หวาน ห่อหมก ปลากะพงนึ่งมะนาว',
      'สัตว์': 'ตัวกินมด ตุ่นปากเป็ด พะยูน ม้าน้ำ กิ้งก่าคาเมเลียน แรด นกเงือก ปลากระเบน ปูเสฉวน ปลาตีน เม่นแคระ คาปิบารา กระรอกบิน ตั๊กแตนตำข้าว แมงดาทะเล สมเสร็จ',
      'ของใช้': 'ที่เจาะกระดาษ แม่กุญแจ เข็มกลัด ไม้เกาหลัง แผ่นรองเมาส์ ตลับเมตร ที่คั่นหนังสือ ไม้ขนไก่ กบเหลาดินสอ ที่ดึงลวดเย็บกระดาษ ลูกกลิ้งเก็บขน ที่รัดสายไฟ ลูกประคบ เข็มทิศ เข็มเย็บผ้า นาฬิกาทราย',
      'อาชีพ': 'ล่าม นักพากย์ นักโบราณคดี ช่างกุญแจ ผู้ประกาศข่าว นักบินอวกาศ นักกายภาพบำบัด นักสืบ นายหน้าขายบ้าน นักเขียนบท บรรณารักษ์ มัคคุเทศก์ นักออกแบบภายใน ช่างจูนเปียโน นักชิมอาหาร นักพยากรณ์อากาศ',
      'กิจกรรม': 'จับสลากของขวัญ ต่อจิ๊กซอว์ พับเครื่องบินกระดาษ ถ่ายรูปติดบัตร ดำน้ำดูปะการัง เดินป่า ล้างฟิล์ม ปักผ้าครอสติช ฝึกขับรถ ต่อแถวซื้อบัตร ตัดต่อวิดีโอ ปล่อยโคมลอย ส่องนก ปั้นแจกัน ล่องแก่ง พายเรือคายัค',
      'สถานที่': 'หอดูดาว ประภาคาร สถานสงเคราะห์สัตว์ โรงรับจำนำ ลานสเกตน้ำแข็ง ห้องอัดเสียง พิพิธภัณฑ์หุ่นขี้ผึ้ง โรงไฟฟ้า ด่านเก็บค่าผ่านทาง ห้องสมุดประชาชน สถานทูต ตลาดประมูลปลา ท้องฟ้าจำลอง ศูนย์รับบริจาคเลือด โรงงานรีไซเคิล บ่อน้ำพุร้อน',
      'ผักผลไม้': 'กระเจี๊ยบเขียว มะขามป้อม เสาวรส สละ พุทรา ลิ้นจี่ ลูกพลับ กระท้อน มะเฟือง ฟักแม้ว อะโวคาโด ต้นอ่อนทานตะวัน สะตอ ดอกขจร ข้าวโพดอ่อน กะหล่ำดาว',
      'ธรรมชาติ': 'แสงเหนือ พายุทราย จันทรุปราคา น้ำขึ้นน้ำลง น้ำค้างแข็ง ปะการัง แนวป่าชายเลน หมอกควัน ฟอสซิล ธารน้ำแข็ง หลุมดำ ฝนดาวตก สุริยุปราคา เกาะภูเขาไฟ ดินถล่ม หินงอกหินย้อย',
      'การเดินทาง': 'เครื่องร่อน รถกระเช้า บอลลูนลมร้อน สะพานแขวน บันไดเลื่อน ป้ายจำกัดความเร็ว เข็มขัดนิรภัย สายพานรับกระเป๋า ตั๋วเที่ยวเดียว ป้ายทะเบียนรถ ด่านตรวจคนเข้าเมือง หนังสือเดินทาง ทางม้าลาย ถุงลมนิรภัย ใบขับขี่ เรือข้ามฟาก',
      'กีฬา': 'กระโดดไกล ล้ำหน้า ลูกเสิร์ฟ การวิ่งผลัด ไตรกีฬา ปีนหน้าผาจำลอง กระโดดค้ำถ่อ สนุกเกอร์ โต้คลื่น ดำน้ำลึก วิ่งข้ามรั้ว มวยปล้ำ ขี่ม้าข้ามสิ่งกีดขวาง ร่มร่อน ยิงจุดโทษ เหรียญทองแดง',
      'ร่างกาย': 'กระดูกไหปลาร้า ขนตา กระดูกสันหลัง แก้วหู รูม่านตา เส้นเอ็น ต่อมเหงื่อ ลายนิ้วมือ กระดูกสะบัก ซี่โครง ฟันคุด กล่องเสียง หลอดลม เส้นเลือดฝอย กระบังลม ไส้ติ่ง',
      'ดนตรีและการแสดง': 'แซกโซโฟน ฉาบ ปี่ชวา กีตาร์เบส วงออร์เคสตรา วาทยกร โน้ตเพลง เสียงประสาน ดนตรีประกอบฉาก นักแสดงแทน ภาพยนตร์เงียบ โขน หนังตะลุง ม่านเวที หางเครื่อง บทละคร',
      'เทคโนโลยี': 'ดาวเทียม จอสัมผัส สัญญาณไวไฟ ปัญญาประดิษฐ์ เครื่องสแกนลายนิ้วมือ ลายน้ำดิจิทัล แผงโซลาร์เซลล์ แว่นเสมือนจริง เครื่องพิมพ์สามมิติ กล้องวงจรปิด ระบบนำทาง รหัสผ่าน ลายเซ็นอิเล็กทรอนิกส์ ตู้ถ่ายสติกเกอร์ ไม้กั้นอัตโนมัติ เครื่องแปลภาษา',
      'ห้องครัว': 'ที่เปิดกระป๋อง ไม้นวดแป้ง ตะแกรงร่อนแป้ง หม้ออัดแรงดัน พิมพ์ทำน้ำแข็ง กระดาษรองอบ เครื่องชั่งดิจิทัล ที่ปอกผลไม้ ตะกร้อตีไข่ เครื่องดูดควัน ที่คั้นมะนาว ขวดบีบซอส กระชอน เครื่องบดกาแฟ ถ้วยตวง คีมคีบน้ำแข็ง',
      'บ้านและที่พัก': 'กริ่งประตู สายล่อฟ้า มิเตอร์น้ำ ถังดับเพลิง เครื่องตรวจจับควัน รางน้ำฝน มุ้งลวด ปลั๊กพ่วง โคมไฟระย้า พรมเช็ดเท้า บานพับประตู กลอนประตู กันสาด ปั๊มน้ำ วอลเปเปอร์ สวิตช์ไฟ',
      'ความรู้สึกและอาการ': 'ลางสังหรณ์ ความทรงจำ ความประทับใจ ความเสียดาย ความกังวล ความมั่นใจ ความผิดหวัง ความภาคภูมิใจ ความโล่งใจ ความผูกพัน ใจสั่น ขนลุก นอนละเมอ สะอึก ฝันร้าย หูอื้อ'
    }
  };
  const TOPICS = 'ของในครัว|ของในห้องน้ำ|ผลไม้|สัตว์ 4 ขา|สัตว์น้ำ|จังหวัดในไทย|ประเทศในเอเชีย|ประเทศในยุโรป|เมนูอาหารตามสั่ง|ขนมไทย|ขนมในร้านสะดวกซื้อ|เครื่องดื่ม|ยี่ห้อรถ|ยี่ห้อมือถือหรือคอม|ของในกระเป๋า|ของในรถ|เสื้อผ้าและเครื่องแต่งกาย|อาชีพ|กีฬา|เครื่องดนตรี|ส่วนของร่างกาย|สี|ดอกไม้|ผัก|รสไอติม|หน้าพิซซ่า|ของที่ใส่ในส้มตำ|ของในหมูกระทะ|แอปในมือถือ|วิชาเรียน|ของในห้องเรียน|นักร้องหรือวงดนตรี|หนังผี|การ์ตูน|ซูเปอร์ฮีโร่|สถานที่เที่ยวในไทย|ของที่ซื้อในตลาดนัด|ของที่มีล้อ|ของที่เป็นวงกลม|ของสีแดง|ของสีเขียว|ของที่มีกลิ่นเหม็น|ของที่ร้อน|ของที่แพง|ข้ออ้างตอนมาสาย|คำที่แฟนชอบพูด|คำที่แม่ชอบบ่น|สิ่งที่ทำก่อนนอน|ของที่เอาไปทะเล|ของที่เอาไปแคมป์ปิ้ง|ของขวัญวันเกิด|ร้านอาหารในห้าง|สิ่งที่น่ากลัว|สัตว์ที่บินได้|แมลง|ของที่ใช้ไฟฟ้า|คำที่ขึ้นต้นด้วย ก|คำที่ขึ้นต้นด้วย ม|ชื่อหมาหรือแมวยอดฮิต|เทศกาลและวันหยุด'.split('|');
  // คำที่ต้องใบ้:คำที่ห้ามพูด 5 คำ
  const TABOO = 'ทะเล:น้ำ,คลื่น,ทราย,ว่ายน้ำ,เกาะ|หมูกระทะ:ย่าง,บุฟเฟต์,เนื้อ,น้ำจิ้ม,เตา|ส้มตำ:มะละกอ,ตำ,เผ็ด,อีสาน,ปลาร้า|ชานมไข่มุก:ดื่ม,หลอด,หวาน,ไต้หวัน,แก้ว|ตำรวจ:จับ,โจร,กฎหมาย,ปืน,สถานี|โรงเรียน:ครู,นักเรียน,เรียน,ห้อง,การบ้าน|มือถือ:โทร,จอ,แอป,ชาร์จ,ไอโฟน|สงกรานต์:น้ำ,สาด,เมษา,ปืน,ปีใหม่|ผี:หลอก,ตาย,กลัว,กลางคืน,วิญญาณ|แมว:เหมียว,สัตว์,หมา,ขน,ทาส|หมอฟัน:ปาก,ถอน,แปรง,เจ็บ,คลินิก|งานแต่ง:เจ้าบ่าว,เจ้าสาว,รัก,ซอง,แหวน|แฟนเก่า:เลิก,รัก,คบ,ลืม,ใหม่|ฝน:ตก,ร่ม,น้ำ,ฟ้า,เปียก|รถติด:ถนน,นาน,ไฟแดง,กรุงเทพ,ขับ|เครื่องบิน:บิน,สนามบิน,ปีก,นักบิน,ฟ้า|คาราโอเกะ:ร้อง,เพลง,ไมค์,เสียง,ห้อง|ลอตเตอรี่:หวย,เลข,รางวัล,ถูก,รวย|วันเกิด:เค้ก,เทียน,อายุ,ของขวัญ,ปี|ฟุตบอล:เตะ,ลูก,ประตู,ทีม,สนาม|กาแฟ:ดื่ม,ขม,ตื่น,ร้าน,ดำ|ทุเรียน:หนาม,เหม็น,ผลไม้,เปลือก,ราชา|ช้าง:งวง,ใหญ่,งา,สัตว์,ป่า|ยุง:กัด,คัน,เลือด,ตบ,บิน|โรงหนัง:ดู,จอ,ตั๋ว,ป๊อปคอร์น,มืด|เซลฟี่:ถ่าย,รูป,กล้อง,หน้า,มือถือ|ฟิตเนส:ออกกำลัง,กล้าม,ยก,วิ่ง,เหงื่อ|ตลาดนัด:ซื้อ,ขาย,ของ,ถูก,เดิน|แม่:ลูก,พ่อ,ผู้หญิง,เลี้ยง,เกิด|เงินเดือน:งาน,สิ้นเดือน,บริษัท,บาท,จ่าย|วันจันทร์:อาทิตย์,ทำงาน,สัปดาห์,ขี้เกียจ,เหลือง|พระจันทร์:ฟ้า,กลางคืน,กลม,ดาว,กระต่าย|หิมะ:หนาว,ขาว,ญี่ปุ่น,ตก,น้ำแข็ง|น้ำแข็ง:เย็น,ละลาย,แก้ว,ตู้เย็น,แข็ง|พิซซ่า:ชีส,อิตาลี,แป้ง,กลม,ถาด|ไข่เจียว:ไก่,ทอด,กระทะ,ข้าว,เหลือง|ร่ม:ฝน,แดด,กาง,ถือ,หุบ|กระจก:ส่อง,หน้า,แตก,เงา,ใส|แปรงสีฟัน:ปาก,ยาสีฟัน,ขน,เช้า,ถู|หมอน:นอน,หัว,เตียง,นุ่ม,หลับ|ไมโครเวฟ:อุ่น,อาหาร,ร้อน,ครัว,ไฟฟ้า|ตู้เย็น:เย็น,แช่,อาหาร,ครัว,ประตู|กุญแจ:ล็อก,ประตู,ไข,บ้าน,รถ|นาฬิกา:เวลา,ข้อมือ,เข็ม,ปลุก,โมง|แว่นตา:ใส่,สายตา,เลนส์,มอง,กรอบ|รองเท้าแตะ:เท้า,ใส่,หนีบ,เดิน,ถอด|กางเกงใน:ใส่,ข้างใน,เสื้อผ้า,ก้น,ซัก|ลิฟต์:ขึ้น,ลง,ชั้น,ตึก,กด|บันได:ขึ้น,ลง,ขั้น,เดิน,ชั้น|ห้องน้ำ:อาบ,ส้วม,สบู่,ชักโครก,ปวด|โรงพยาบาล:หมอ,ป่วย,พยาบาล,ยา,เตียง|สวนสัตว์:สัตว์,กรง,ดู,เขาดิน,เด็ก|วัด:พระ,ทำบุญ,ไหว้,เจดีย์,ธูป|ชายหาด:ทะเล,ทราย,คลื่น,แดด,นอน|ภูเขา:สูง,ปีน,เดิน,ดอย,ยอด|แคมป์ปิ้ง:เต็นท์,ป่า,นอน,กองไฟ,เที่ยว|ญี่ปุ่น:ซูชิ,โตเกียว,ประเทศ,ซากุระ,ฟูจิ|เกาหลี:ซีรีส์,กิมจิ,ประเทศ,โซล,ไอดอล|ซูเปอร์ฮีโร่:ช่วย,พลัง,หนัง,บิน,ผ้าคลุม|ไดโนเสาร์:สูญพันธุ์,ใหญ่,โบราณ,สัตว์,กระดูก|หุ่นยนต์:เหล็ก,เครื่อง,คน,อนาคต,โปรแกรม|นักร้อง:เพลง,เสียง,ไมค์,วง,เวที|เชฟ:ทำอาหาร,ครัว,หมวก,มีด,อร่อย|ครู:สอน,นักเรียน,โรงเรียน,กระดาน,การบ้าน|ไรเดอร์:ส่ง,อาหาร,มอเตอร์ไซค์,แอป,สั่ง|ง่วง:นอน,หลับ,หาว,ตา,เหนื่อย|อกหัก:รัก,เสียใจ,เลิก,ร้องไห้,แฟน|โกหก:จริง,พูด,หลอก,จับ,เชื่อ|อิจฉา:คนอื่น,อยาก,ได้,หมั่นไส้,ดีกว่า|เขิน:อาย,หน้าแดง,ชอบ,จีบ,ยิ้ม|ไดเอต:ผอม,อ้วน,กิน,น้ำหนัก,ลด|ปาร์ตี้:เพื่อน,สนุก,งาน,เพลง,ดื่ม'.split('|').map(s => { const [w, x] = s.split(':'); return { w, x: x.split(',') }; });
  const HANDS = 5, CHIPS = 10; // ไพ่ใบเดียว: กี่ตา และชิปเริ่มต้น
  const MISSIONS = 'พูดคำว่า “จริง ๆ นะ”|หัวเราะก่อนตอบ|พูดชื่อของกิน 1 อย่าง|ทำหน้าครุ่นคิด 3 วินาทีก่อนตอบ|พูดถึงอากาศ|พูดชื่อเพื่อนในวง 1 คน|ตอบแล้วถอนหายใจ|พูดตัวเลข 1 ตัว|ตอบด้วยเสียงกระซิบ|พูดคำว่า “เมื่อก่อน”|ชมคนที่ถาม|พูดชื่อสี 1 สี|เกาหัวตอนตอบ|พูดถึงแม่|จบประโยคด้วย “ใช่ไหมล่ะ”'.split('|');

  const LEVELS = {easy:'ง่าย',mixed:'คละ',hard:'ยาก'};
  const cards = Object.entries(WORDS).flatMap(([level,groups]) =>
    Object.entries(groups).flatMap(([cat,s])=>s.split(' ').map(word=>({level,cat,word}))));
  function nextWord(r) {
    const pool=cards.filter(c=>r.level==='mixed'||c.level===r.level);
    let fresh=pool.filter(c=>!r.usedWords.has(c.word));
    if(!fresh.length){
      for(const c of pool)r.usedWords.delete(c.word);
      fresh=pool.filter(c=>c.word!==r.lastWord);
    }
    const c=fresh[rnd(fresh.length)];
    r.usedWords.add(c.word);r.lastWord=c.word;
    return [c.cat,c.word];
  }

  const rnd = n => Math.floor(Math.random() * n);
  const shuf = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const rid = n => Array.from({ length: n }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[rnd(31)]).join('');
  const draw = (r, k, list) => { if (!r.deck[k] || !r.deck[k].length) r.deck[k] = shuf([...list.keys()]); return list[r.deck[k].pop()]; };
  const P = (r, id) => r.P.find(p => p.id === id);
  const bump = r => { r.v++; r.touched = Date.now(); };

  function newRoom(code, game) { return { code, game, ph: 'lobby', v: 1, P: [], host: null, deck: {}, end: 0, turnUp: {}, kingOn: true, askMin: 4, level:'mixed', usedWords:new Set(), completed:0, kings: {}, done: {}, g: null, touched: Date.now() }; }
  function join(r, name, tok) {
    if (r.P.length >= MAX) throw new Error('ห้องเต็มแล้ว (20 คน)');
    let base = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 12); if (!base) throw new Error('ใส่ชื่อเล่นก่อนนะ');
    let n = base, i = 2; while (r.P.some(p => p.n === n)) n = base + ' ' + i++;
    let c = 0; while (r.P.some(p => p.c === c)) c++; // ตัวการ์ตูนประจำตัว
    const p = { c, id: rid(6), tok: tok || rid(24), n, score: 0, wins:0, played:0, byGame:Object.fromEntries(Object.keys(GAMES).map(k=>[k,0])), on: true, in: false, gone: false };
    r.P.push(p); if (!P(r, r.host)) r.host = p.id; bump(r); return p;
  }
  function passHost(r) { const h = P(r, r.host); if (h && h.on && !h.gone) return; const q = r.P.find(p => p.on && !p.gone); if (q && q.id !== r.host) { r.host = q.id; bump(r); } }
  function setOn(r, id, on) { const p = P(r, id); if (p && p.on !== on) { p.on = on; bump(r); } }

  function phase(r, ph, sec) { r.ph = ph; r.end = sec ? Date.now() + sec * 1000 : 0; r.dur = sec || 0; r.done = {}; r.turnNo = (r.turnNo || 0) + 1; bump(r); }
  const live = r => r.g.ids.filter(id => !r.g.dead.includes(id));
  const isIn = (r, id) => r.g && r.g.ids.includes(id);

  function start(r) {
    r.P = r.P.filter(p => !p.gone);
    const ps = r.P.filter(p => p.on), n = ps.length, G = GAMES[r.game];
    if (n < G.min) throw new Error(`เกมนี้ต้องมีอย่างน้อย ${G.min} คน`);
    if (n > (G.max || MAX)) throw new Error(`${G.n}เล่นได้สูงสุด ${G.max} คน`);
    r.P.forEach(p => p.in = ps.includes(p));
    const ids = shuf(ps.map(p => p.id)), g = r.g = { ids, sharp:new Set(), suspected:new Set(), awards:{}, role: {}, dead: [], votes: {}, i: 0, rounds: ROUNDS[r.game] || 1, re: false };
    const rest = shuf([...ids]), give = (role, k) => { for (let i = 0; i < k; i++) g.role[rest.pop()] = role; };
    if (r.game === 'duck') { const d = draw(r, 'duck', PAIRS); g.w = rnd(2) ? d : [d[1], d[0]]; give('odd', n <= 6 ? 1 : n <= 12 ? 2 : 3); give('main', rest.length); }
    if (r.game === 'spy') { g.place = draw(r, 'spy', PLACES); g.list = shuf([g.place, ...shuf(PLACES.filter(x => x !== g.place)).slice(0, 15)]); g.mis = {}; const m = shuf([...MISSIONS]); ids.forEach((id, i) => g.mis[id] = [m[i % m.length], m[(i + 7) % m.length]]); give('spy', 1); give('local', rest.length); }
    if (r.game === 'word') {
      [g.cat, g.word] = nextWord(r);
      rest.sort((a, b) => (r.turnUp[b] || 0) - (r.turnUp[a] || 0)); g.ans = rest[rest.length - 1]; r.turnUp[g.ans] = (r.turnUp[g.ans] || 0) + 1; give('ans', 1); shuf(rest);
      give('lead', n <= 8 ? 1 : 2); give('guess', rest.length);
    }
    if (r.game === 'wolf') { give('wolf', n <= 6 ? 1 : n <= 10 ? 2 : n <= 14 ? 3 : 4); give('doc', 1); give('seer', 1); give('vil', rest.length); g.day = 0; g.saw = []; }
    if (r.game === 'bomb') { g.hold = ids[0]; g.hits = {}; g.n = 0; return arm(r); }
    if (r.game === 'dice') { const k = n === 2 ? 5 : n <= 4 ? 4 : 3; g.dice = Object.fromEntries(ids.map(i => [i, k])); g.cur = ids[0]; return shake(r); }
    if (r.game === 'taboo') {
      g.teams = n < 4 ? [ids] : [ids.filter((_, i) => i % 2 === 0), ids.filter((_, i) => i % 2)];
      g.turns = n === 2 ? 4 : n === 3 ? 3 : 6; g.goal = n < 4 ? g.turns * 3 : 0; g.pts = [0, 0]; g.tt = [0, 0]; g.tn = 0; return ready(r);
    }
    if (r.game === 'poker') { g.chips = Object.fromEntries(ids.map(i => [i, CHIPS])); g.rn = 0; return hand(r); }
    phase(r, 'reveal');
  }

  /* ระเบิดเวลา: เวลาบึ้มเป็นความลับ ห้ามส่งให้ผู้เล่น (ดู left ใน view) */
  function arm(r) { r.g.topic = draw(r, 'bomb', TOPICS); if (!here(r, r.g.hold)) r.g.hold = after(r); phase(r, 'arm', 7); }
  const here = (r, id) => { const p = P(r, id); return p && p.on && !p.gone; };
  function after(r) { const a = r.g.ids, i = a.indexOf(r.g.hold); for (let k = 1; k < a.length; k++) if (here(r, a[(i + k) % a.length])) return a[(i + k) % a.length]; return r.g.hold; }
  function pass(r) { r.g.hold = after(r); r.done = {}; r.turnNo++; bump(r); }

  const stay = r => r.g.ids.filter(i => P(r, i) && !P(r, i).gone);
  const best = (r, m) => { const a = stay(r), top = Math.max(...a.map(i => m[i])); finish(r, a.filter(i => m[i] === top), 'town'); };

  /* เต๋าโกหก: เต๋าของแต่ละคนเป็นความลับจนกว่าจะเปิด */
  function shake(r) { const g = r.g; g.cup = {}; stay(r).forEach(i => g.cup[i] = Array.from({ length: g.dice[i] }, () => 1 + rnd(6)).sort()); g.bid = null; g.open = null; diceTurn(r); }
  const pool = g => Object.values(g.cup).flat();
  const higher = (b, n, f) => !b || n > b.n || (n === b.n && f > b.f);
  function diceTurn(r) { if (!stay(r).includes(r.g.cur)) r.g.cur = afterDice(r, r.g.cur); phase(r, 'dice', here(r, r.g.cur) ? 90 : 6); }
  function afterDice(r, id) { const a = r.g.ids, i = a.indexOf(id), s = stay(r); for (let k = 1; k <= a.length; k++) if (s.includes(a[(i + k) % a.length])) return a[(i + k) % a.length]; }
  function bid(r, id, v) {
    const g = r.g; if (!v || !Number.isInteger(v.n) || !Number.isInteger(v.f) || v.n < 1 || v.n > pool(g).length || v.f < 1 || v.f > 6 || !higher(g.bid, v.n, v.f)) return;
    g.bid = { n: v.n, f: v.f, by: id }; g.cur = afterDice(r, id); diceTurn(r);
  }
  function liar(r, id) { const g = r.g; if (!g.bid) return; const c = pool(g).filter(x => x === g.bid.f).length; g.open = { c, by: id, lose: c >= g.bid.n ? id : g.bid.by }; phase(r, 'open', 12); }

  /* คำต้องห้าม: 2–3 คนช่วยกันทำคำให้ถึงเป้า 4 คนขึ้นไปแข่งสองทีม */
  const side = g => g.teams.length > 1 ? g.tn % 2 : 0;
  function ready(r) {
    const g = r.g; if (g.tn >= g.turns) { const [a, b] = g.pts; return g.goal ? (a >= g.goal ? finish(r, stay(r), 'town') : finish(r, [], 'none')) : a === b ? finish(r, stay(r), 'draw') : finish(r, g.teams[a > b ? 0 : 1], 'town'); }
    const t = side(g), m = g.teams[t], ok = m.filter(i => here(r, i)), c = ok.length ? ok : m.filter(i => stay(r).includes(i));
    let d; do d = m[g.tt[t]++ % m.length]; while (!c.includes(d)); g.desc = d; g.log = []; phase(r, 'tbready', 40);
  }
  function card(r, how) { const g = r.g; if (how) g.log.push([g.card.w, how]); if (how === 'hit') g.pts[side(g)]++; g.card = draw(r, 'taboo', TABOO); r.done = {}; r.turnNo++; bump(r); }

  /* ไพ่ใบเดียว: ทุกคนเห็นไพ่คนอื่น แต่ไม่เห็นของตัวเอง (ดู view) */
  function hand(r) { const g = r.g, d = shuf(Array.from({ length: 24 }, (_, i) => i % 12 + 1)); g.hand = {}; g.pick = {}; g.gain = null; stay(r).forEach(i => g.hand[i] = d.pop()); phase(r, 'hand', 90); }
  function reveal(r) {
    const g = r.g, a = stay(r), F = a.filter(i => g.pick[i] === 'fight'), top = Math.max(0, ...F.map(i => g.hand[i])), W = F.filter(i => g.hand[i] === top); let pot = 0; g.gain = {};
    a.forEach(i => { const x = !F.length || W.includes(i) ? 0 : Math.min(g.chips[i], F.includes(i) ? 3 : 1); g.gain[i] = -x; pot += x; });
    W.forEach(i => g.gain[i] = Math.floor(pot / W.length)); a.forEach(i => g.chips[i] += g.gain[i]); phase(r, 'show', 12);
  }

  /* มีคนออกกลางเกมเล็ก */
  function left(r, id) {
    const g = r.g; if (stay(r).length < 2 || (g.teams && g.teams.some(t => !t.some(i => stay(r).includes(i))))) { r.ph = 'lobby'; r.g = null; r.end = 0; return bump(r); }
    if (r.game === 'bomb') return r.ph === 'bomb' && g.hold === id ? pass(r) : undefined;
    if (r.game === 'dice') { if (r.ph === 'dice') { delete g.cup[id]; if (g.bid && (g.bid.by === id || g.bid.n > pool(g).length)) g.bid = null; diceTurn(r); } return; }
    if (r.game === 'taboo') { if (g.desc === id && r.ph !== 'tbend') { if (r.ph === 'tb') g.tn++; ready(r); } return; }
    check(r);
  }
  const SMALL = ['bomb', 'dice', 'taboo', 'poker'];

  /* ใครบ้างที่ต้องกดในช่วงนี้ */
  function need(r) {
    const g = r.g; if (!g) return [];
    const a = { reveal: () => g.ids, turn: () => [g.ids[g.i % g.ids.length]], talk: () => live(r), vote: () => live(r), night: () => live(r), ask: () => [g.ans], guess: () => g.ids.filter(i => g.role[i] === 'spy'), king: () => [g.king], bomb: () => [g.hold], dice: () => [g.cur], tbready: () => [g.desc], tb: () => [g.desc], hand: () => g.ids }[r.ph];
    return a ? a().filter(id => !P(r, id) ? false : !P(r, id).gone) : [];
  }
  function check(r) { if (['arm', 'bomb', 'boom', 'dayend', 'dice', 'open', 'tb', 'tbend', 'show'].includes(r.ph)) return; // ช่วงพวกนี้เดินตามเวลา
    const n = need(r), d = n.filter(i => r.done[i]).length; if (r.ph === 'talk' ? d > n.length / 2 || !n.length : d >= n.length) next(r); }
  function next(r) {
    const g = r.g;
    switch (r.ph) {
      case 'reveal': return r.game === 'wolf' ? night(r) : r.game === 'word' ? phase(r, 'ask', r.askMin * 60) : phase(r, 'turn');
      case 'turn': if (++g.i >= g.ids.length * g.rounds) return phase(r, 'talk', r.game === 'spy' ? 180 : 120); if (P(r, g.ids[g.i % g.ids.length]).gone) return next(r); return phase(r, 'turn');
      case 'talk': g.re = false; return vote(r, live(r));
      case 'vote': return tally(r);
      case 'ask': return finish(r, [], 'none');
      case 'guess': return finish(r, g.ids.filter(i => g.role[i] !== 'spy'), 'town');
      case 'night': return dawn(r);
      case 'dayend': return night(r);
      case 'king': return phase(r, 'result');
      case 'arm': return phase(r, 'bomb', FUSE[0] + Math.random() * (FUSE[1] - FUSE[0]));
      case 'bomb': g.hits[g.hold] = (g.hits[g.hold] || 0) + 1; g.n++; return phase(r, 'boom', 7);
      case 'boom': { if (g.n < BOMBS) return arm(r); const a = stay(r), h = i => g.hits[i] || 0, lo = Math.min(...a.map(h)), w = a.filter(i => h(i) === lo); return w.length === a.length ? finish(r, [], 'none') : finish(r, w, 'town'); }
      case 'dice': return g.bid ? liar(r, g.cur) : bid(r, g.cur, { n: 1, f: g.cup[g.cur][0] });
      case 'open': { const x = g.open.lose; if (stay(r).includes(x)) { if (--g.dice[x] < 1) return best(r, g.dice); g.cur = x; } return shake(r); }
      case 'tbready': g.card = draw(r, 'taboo', TABOO); return phase(r, 'tb', 60);
      case 'tb': g.log.push([g.card.w, 'time']); return phase(r, 'tbend', 10);
      case 'tbend': g.tn++; return ready(r);
      case 'hand': return reveal(r);
      case 'show': return ++g.rn >= HANDS ? best(r, g.chips) : hand(r);
    }
  }
  function vote(r, cand) { r.g.cand = cand.filter(i => i !== r.g.ans); r.g.votes = {}; phase(r, 'vote', 90); }
  function tally(r) {
    const g = r.g, c = {}; Object.values(g.votes).forEach(t => c[t] = (c[t] || 0) + 1);
    const top = Math.max(0, ...Object.values(c)), win = Object.keys(c).filter(k => c[k] === top);
    if (win.length !== 1) { if (!g.re) { g.re = true; return vote(r, win.length ? win : g.cand); } return out(r, null); }
    out(r, win[0]);
  }
  function out(r, id) {
    const g = r.g, by = f => g.ids.filter(i => f(g.role[i])); g.out = id; const role = g.role[id];
    // Record the decisive ballot only. Earlier votes stay private, even after a tied vote.
    for(const [voter,target] of Object.entries(g.votes)){
      g.suspected.add(target);
      if(!hidden(g.role[voter]) && hidden(g.role[target]))g.sharp.add(voter);
    }
    if (r.game === 'duck') return role === 'odd' ? finish(r, by(x => x === 'main'), 'town') : finish(r, by(x => x === 'odd'), 'bad');
    if (r.game === 'word') return role === 'lead' ? finish(r, by(x => x !== 'lead'), 'town') : finish(r, by(x => x === 'lead'), 'bad');
    if (r.game === 'spy') return role === 'spy' ? phase(r, 'guess', 45) : finish(r, by(x => x === 'spy'), 'bad');
    if (id) g.dead.push(id); if (!over(r)) phase(r, 'dayend', 8);
  }
  function over(r) {
    const g = r.g, L = live(r), w = L.filter(i => g.role[i] === 'wolf').length;
    if (!w) { finish(r, g.ids.filter(i => g.role[i] !== 'wolf'), 'town'); return true; }
    if (w >= L.length - w) { finish(r, g.ids.filter(i => g.role[i] === 'wolf'), 'bad'); return true; }
    return false;
  }
  function night(r) { const g = r.g; g.day++; g.pick = {}; g.look = null; g.save = null; phase(r, 'night', 90); }
  function dawn(r) {
    const g = r.g, c = {}; live(r).filter(i => g.role[i] === 'wolf' && r.done[i] && g.pick[i]).forEach(i => c[g.pick[i]] = (c[g.pick[i]] || 0) + 1);
    const top = Math.max(0, ...Object.values(c)), t = shuf(Object.keys(c).filter(k => c[k] === top))[0];
    g.last = g.save; g.bit = t && t !== g.save ? t : null; if (g.bit) g.dead.push(g.bit);
    if (!over(r)) phase(r, 'talk', 180);
  }
  const hidden = role => ['wolf','spy','lead','odd'].includes(role);
  function finish(r,ids,side) {
    const g=r.g;
    if(g.win)return;
    g.win=ids;g.side=side;
    if(ids.length){
      r.completed++;
      for(const id of g.ids){
        const p=P(r,id); if(!p||p.gone)continue;
        const won=ids.includes(id);
        const bonus=g.sharp.has(id)?'โหวตถูก':
          won&&g.role[id]==='spy'&&g.said===g.place?'ทายสถานที่ถูก':
          won&&hidden(g.role[id])&&!g.suspected.has(id)?'ไม่มีใครโหวตจับ':'';
        const gain=(won?3:0)+(bonus?1:0);
        p.played++;
        p.wins+=Number(won);
        p.score+=gain;
        p.byGame[r.game]+=gain;
        g.awards[id]={gain,bonus};
      }
    }
    phase(r,'result');
  }

  /* พระราชา: สุ่มจากคนที่ชนะตานี้ ใครเป็นมาน้อยสุดได้ก่อน จะได้ไม่ซ้ำคนเดิม */
  const heirs = r => r.kingOn && r.g && !r.g.king ? r.g.win.filter(i => P(r, i) && !P(r, i).gone) : [];
  function crown(r) {
    const h = heirs(r); if (!h.length) return;
    const c = h.length > 1 ? h.filter(i => i !== r.lastKing) : h; // ไม่ให้คนเดิมสองตาติด
    const low = Math.min(...c.map(i => r.kings[i] || 0)), k = shuf(c.filter(i => (r.kings[i] || 0) === low))[0];
    r.kings[k] = (r.kings[k] || 0) + 1; r.g.pool = h; r.g.king = r.lastKing = k; phase(r, 'king');
  }

  function act(r, id, a) {
    const p = P(r, id), g = r.g, host = id === r.host; if (!p || !a) return;
    const must = need(r).includes(id) && !r.done[id], done = () => { r.done[id] = 1; bump(r); check(r); };
    switch (a.t) {
      case 'game': if (host && (r.ph === 'lobby' || r.ph === 'result') && typeof a.v==='string' && Object.hasOwn(GAMES,a.v)) { r.game = a.v; r.ph = 'lobby'; r.g = null; bump(r); } return;
      case 'start': if (host && (r.ph === 'lobby' || r.ph === 'result')) start(r); return;
      case 'king': if (host && r.ph === 'result') crown(r); return;
      case 'level': if(host && r.ph==='lobby' && r.game==='word' && Object.hasOwn(LEVELS,a.v) && typeof a.v==='string'){r.level=a.v;bump(r);} return;
      case 'time': if (host && r.ph==='lobby' && r.game==='word' && TIMES.includes(a.v)) { r.askMin = a.v; bump(r); } return; // มีผลตาถัดไป
      case 'kingOn': if (host) { r.kingOn = !r.kingOn; bump(r); } return;
      case 'lobby': if (host) { r.ph = 'lobby'; r.g = null; r.end = 0; bump(r); } return;
      case 'kick': if (host && a.v !== id && r.ph === 'lobby') { r.P = r.P.filter(x => x.id !== a.v); bump(r); } return;
      case 'force': if (host && g && r.ph !== 'result' && a.n === r.turnNo) r.ph === 'bomb' ? pass(r) : next(r); return;
      case 'leave': p.gone = true; p.on = false; if (!g || r.ph === 'lobby' || r.ph === 'result' || !isIn(r, id)) r.P = r.P.filter(x => x !== p); bump(r); passHost(r); if (g && r.ph !== 'result' && r.ph !== 'lobby') { if (!r.P.some(x => x.in && !x.gone)) { r.ph = 'lobby'; r.g = null; } else if (SMALL.includes(r.game) && r.ph !== 'king') left(r, id); else check(r); } return;
    }
    if (a.t === 'foul' && r.ph === 'tb' && a.n === r.turnNo && g.teams.length > 1 && g.teams[1 - side(g)].includes(id)) return card(r, 'foul');
    if (!must || a.n !== r.turnNo) return; // กันกดซ้ำหรือกดค้างจากหน้าก่อน
    if (a.t === 'ok' && ['reveal', 'turn', 'talk', 'king', 'tbready'].includes(r.ph)) return done();
    if (r.ph === 'dice') { if (a.t === 'bid') bid(r, id, a.v); if (a.t === 'liar') liar(r, id); return; }
    if (r.ph === 'tb') { if (a.t === 'hit' || a.t === 'skip') card(r, a.t); return; }
    if (r.ph === 'hand') { if (a.t === 'fight' || a.t === 'fold') { g.pick[id] = a.t; done(); } return; }
    if (a.t === 'vote' && r.ph === 'vote' && g.cand.includes(a.v) && a.v !== id) { g.votes[id] = a.v; return done(); }
    if (r.ph === 'bomb' && a.t === 'ok') return pass(r);
    if (r.ph === 'ask') { if (a.t === 'solved') { g.re = false; g.solved = true; return vote(r, live(r)); } if (a.t === 'giveup') return finish(r, [], 'none'); }
    if (r.ph === 'guess' && a.t === 'guess' && g.list.includes(a.v)) { g.said = a.v; return a.v === g.place ? finish(r, [id], 'bad') : next(r); }
    if (r.ph === 'night') {
      const role = g.role[id], L = live(r);
      if (role === 'vil' && a.t === 'ok') return done();
      if (role === 'wolf' && (a.t==='aim'||a.t==='bite') && L.includes(a.v) && g.role[a.v] !== 'wolf') { g.pick[id] = a.v; if (a.t === 'bite') return done(); if (a.t === 'aim') return bump(r); }
      if (role === 'doc' && a.t === 'save' && L.includes(a.v) && a.v !== g.last) { g.save = a.v; return done(); }
      if (role === 'seer') { if (a.t === 'look' && !g.look && L.includes(a.v) && a.v !== id) { g.look = { id: a.v, wolf: g.role[a.v] === 'wolf' }; g.saw.push(g.look); return bump(r); } if (a.t === 'ok' && g.look) return done(); }
    }
  }
  function tick(r, now) {
    if (r.ph === 'ask' && r.end) { const t = 1 - (r.end - now) / 1000 / r.dur, h = (t >= .25) + (t >= .5); if (h !== (r.g.hl || 0)) { r.g.hl = h; bump(r); } }
    if (r.end && now >= r.end) { r.end = 0; next(r); } }

  const ROLE = { wolf: 'หมาป่า', doc: 'หมอ', seer: 'นักพยากรณ์', vil: 'ชาวบ้าน' };
  function secret(r, id) {
    const g = r.g, k = g.role[id], nm = i => P(r, i) ? P(r, i).n : '?'; if (!k) return null;
    if (r.game === 'duck') return { h: 'คำของคุณ', b: g.w[k === 'odd' ? 1 : 0], s: 'คนอื่นอาจได้คำไม่เหมือนคุณ ใบ้กลาง ๆ ไว้ก่อน' };
    if (r.game === 'spy') return k === 'spy' ? { h: 'คุณคือ', b: 'สายลับ', s: 'คุณไม่รู้สถานที่ ฟังเพื่อนแล้วตอบให้เนียน', list: g.list, lh: 'สถานที่ที่เป็นไปได้', m: g.mis[id][Math.min(Math.floor(g.i / g.ids.length), 1)] } : { h: 'ทุกคนอยู่ที่', b: g.place, s: 'ห้ามพูดชื่อนี้ มีสายลับ 1 คนที่ไม่รู้', m: g.mis[id][Math.min(Math.floor(g.i / g.ids.length), 1)] };
    if (r.game === 'word') return k === 'ans'
      ? {h:'คุณเป็นผู้นำ · คำลับคือ', b:g.word, s:'ตอบได้แค่ “ใช่” “ไม่ใช่” หรือ “ไม่แน่ใจ” เมื่อเพื่อนทายถูก ให้กด “มีคนทายถูกแล้ว”'}
      : k === 'lead'
      ? {h:'คุณเป็น Insider · คำลับคือ', b:g.word, s:'ถามนำให้เพื่อนทายถูก อย่าให้ใครรู้ว่าคุณเห็นคำลับ ห้ามเฉลยเอง'}
      : {h:'คุณเป็น', b:'นักทาย', s:'ถามผู้นำเพื่อทายคำ แล้วสังเกตว่าใครถามนำ เขาอาจเป็น Insider'};
    const S = { wolf: 'กลางคืนเลือกเหยื่อ กลางวันทำตัวเป็นชาวบ้าน', doc: 'กลางคืนเลือกช่วยได้ 1 คน', seer: 'กลางคืนส่องได้ 1 คนว่าเป็นหมาป่าไหม', vil: 'กลางคืนแค่กดเข้านอน กลางวันช่วยจับหมาป่า' }[k];
    const o = { h: 'คุณคือ', b: ROLE[k], s: S, k };
    if (k === 'wolf') { o.lh = 'ฝูงของคุณ'; o.list = g.ids.filter(i => g.role[i] === 'wolf' && i !== id).map(nm); if (!o.list.length) o.list = ['คุณตัวเดียว']; }
    if (k === 'seer' && g.saw.length) { o.lh = 'ที่ส่องไปแล้ว'; o.list = g.saw.map(x => nm(x.id) + (x.wolf ? ' เป็นหมาป่า' : ' ไม่ใช่หมาป่า')); }
    return o;
  }

  function view(r, id) {
    const me = P(r, id); if (!me) return { v: r.v, kicked: true };
    const g = r.g, nd = need(r), inn = isIn(r, id), pub = i => ({ id: i, n: P(r, i) ? P(r, i).n : '?', c: P(r, i) ? P(r, i).c : 0 });
    const o = { v: r.v, code: r.code, game: r.game, ph: r.ph, no: r.turnNo || 0, left: r.end && r.ph !== 'bomb' ? Math.max(0, r.end - Date.now()) : null, min: GAMES[r.game].min, max: GAMES[r.game].max || MAX,
      me: { id, n: me.n, c: me.c, host: id === r.host, in: inn, dead: !!g && g.dead.includes(id), score: me.score }, host: P(r, r.host) ? P(r, r.host).n : '',
      P: r.P.filter(p => !p.gone).map(p => ({ id: p.id, n: p.n, c: p.c, s: p.score, wins:p.wins, played:p.played, by:{...p.byGame},
        ...(r.ph==='result'&&g&&g.awards[p.id]?g.awards[p.id]:{}), on: p.on, h: p.id === r.host, dead: !!g && g.dead.includes(p.id) })), todo: null };
    o.completed=r.completed; o.level=r.level;
    o.kingOn = r.kingOn; o.askMin = r.askMin; o.times = TIMES;
    if (!g) return o;
    if (g.king) o.king = pub(g.king);
    if (r.ph === 'king') o.pool = g.pool.map(pub);
    if (r.ph === 'result') o.heirs = heirs(r).length;
    o.nd = nd.length; o.dn = nd.filter(i => r.done[i]).length;
    if (r.ph !== 'night') o.wait = nd.filter(i => !r.done[i]).map(pub);
    if (inn && r.ph !== 'result' && r.ph !== 'king') o.mine = secret(r, id);
    const must = nd.includes(id) && !r.done[id];
    if (r.ph === 'turn') {
      const a = g.ids, L = a.length, i = g.i % L, rd = Math.floor(g.i / L) + 1, here = x => P(r, x) && !P(r, x).gone;
      let x = g.i + 1; while (x < L * g.rounds && !here(a[x % L])) x++;
      o.cur = pub(a[i]); o.nx = x < L * g.rounds ? pub(a[x % L]) : null; o.rd = [rd, g.rounds]; o.pos = [i + 1, L];
      if (r.game === 'spy') { let t = i + rd; while (t < i + 2 * L && (t % L === i || !here(a[t % L]))) t++; o.to = pub(a[t % L]); } // รอบ 2 ได้ถามคนใหม่
    }
    if (r.game === 'dice') {
      o.dice = g.ids.filter(i => stay(r).includes(i)).map(i => ({ ...pub(i), k: g.dice[i], ...(r.ph === 'open' ? { cup: g.cup[i] } : {}) })); o.sum = pool(g).length;
      if (r.ph !== 'result') o.cup = g.cup[id] || []; o.cur = pub(g.cur); o.bid = g.bid ? { n: g.bid.n, f: g.bid.f, by: pub(g.bid.by) } : null;
      if (r.ph === 'open') o.open = { c: g.open.c, by: pub(g.open.by), lose: pub(g.open.lose) };
    }
    if (r.game === 'taboo') {
      const t = side(g), my = g.teams.findIndex(x => x.includes(id)), foe = g.teams.length > 1 && my === 1 - t;
      o.tb = { my, cur: t, teams: g.teams.map(x => x.filter(i => stay(r).includes(i)).map(pub)), pts: g.pts, goal: g.goal, desc: pub(g.desc), tn: g.tn, turns: g.turns, log: g.log, foe };
      if (r.ph === 'tb' && (id === g.desc || foe)) o.word2 = g.card; // คนทายต้องไม่ได้รับการ์ด
    }
    if (r.game === 'poker') {
      const open = r.ph === 'show' || r.ph === 'result' || r.ph === 'king';
      o.pk = stay(r).map(i => ({ ...pub(i), chips: g.chips[i], card: open || i !== id ? g.hand[i] : null, done: !!g.pick[i], ...(open ? { pick: g.pick[i] || 'fold', gain: g.gain[i] } : {}) })); o.rn = g.rn + 1; o.hands = HANDS;
    }
    if (r.game === 'bomb') { o.topic = g.topic; o.hold = pub(g.hold); o.nx = pub(after(r)); o.bn = g.n; o.bt = BOMBS; if (r.ph === 'result') o.hits = g.ids.filter(i => g.hits[i]).map(i => ({ ...pub(i), x: g.hits[i] })); }
    if (r.ph === 'ask') { const t = 1 - o.left / 1000 / r.dur; o.ans = pub(g.ans); o.hint = [t >= .25 ? g.cat : null, t >= .5 ? g.word[0] : null]; }
    if (r.ph === 'talk' && r.game === 'wolf') { o.bit = g.bit ? pub(g.bit) : null; o.day = g.day; }
    if (r.ph === 'vote' && r.game==='word' && g.solved) o.word=g.word;
    if (r.ph === 'vote') { o.cand = g.cand.filter(i => i !== id).map(pub); o.re = g.re; }
    if (r.ph === 'dayend') { o.out = g.out ? pub(g.out) : null; o.outWolf = g.role[g.out] === 'wolf'; }
    if (r.ph === 'guess') o.spy = pub(g.out);
    if (r.ph === 'night') {
      o.day=g.day;
      if (g.role[id]==='wolf' && !g.dead.includes(id)) {
        const pack=live(r).filter(i=>g.role[i]==='wolf'&&i!==id);
        o.pack=pack.map(i=>pub(i).n);
        o.packVotes=pack.filter(i=>g.pick[i]).map(i=>({
          name:pub(i).n, target:pub(g.pick[i]).n, locked:!!r.done[i]
        }));
      }
    }
    if (must) {
      o.todo = r.ph;
      if (r.ph === 'guess') o.list = g.list;
      if (r.ph === 'night') {
        const k = g.role[id], L = live(r); o.todo = 'night-' + k;
        if (k === 'wolf') { o.cand = L.filter(i => g.role[i] !== 'wolf').map(i => ({ ...pub(i), by: L.filter(w => w !== id && g.role[w]==='wolf' && g.pick[w] === i).map(w => (r.done[w] ? '✓✓ ' : '✓ ') + pub(w).n) })); o.aim = g.pick[id] || null; }
        if (k === 'doc') o.cand = L.filter(i => i !== g.last).map(pub);
        if (k === 'seer') { if (g.look) { o.todo = 'night-saw'; o.look = { ...pub(g.look.id), wolf: g.look.wolf }; } else o.cand = L.filter(i => i !== id).map(pub); }
      }
    }
    if (r.ph === 'result') {
      o.win = g.win.includes(id); o.side = g.side; o.out = g.out ? pub(g.out) : null;
      const bad = { duck: 'odd', spy: 'spy', word: 'lead', wolf: 'wolf' }[r.game]; o.bad = ['dice', 'taboo', 'poker'].includes(r.game) ? g.win.slice(0, 6).map(pub) : r.game === 'bomb' ? g.ids.filter(i => g.hits[i]).map(pub) : g.ids.filter(i => g.role[i] === bad).map(pub);
      o.w = g.w; o.place = g.place; o.word = g.word; o.said = g.said || null; o.ansN = g.ans ? pub(g.ans).n : null; o.solved = !!g.solved;
      if (r.game === 'wolf') o.sp = g.ids.filter(i => ['doc', 'seer'].includes(g.role[i])).map(i => pub(i).n + ' ' + ROLE[g.role[i]]);
      const c = {}; Object.values(g.votes).forEach(t => c[t] = (c[t] || 0) + 1); o.tally = Object.entries(c).sort((a, b) => b[1] - a[1]).map(([i, n]) => [pub(i).n, n]);
    }
    return o;
  }

  /* บอทสำหรับโหมดลองกดคนเดียว */
  function bot(v) {
    const n = v.no, any = a => a[rnd(a.length)];
    switch (v.todo) {
      case 'reveal': case 'turn': case 'talk': case 'king': case 'bomb': case 'tbready': case 'night-vil': case 'night-saw': return { t: 'ok', n };
      case 'vote': return { t: 'vote', v: any(v.cand).id, n };
      case 'ask': return { t: 'solved', n };
      case 'guess': return { t: 'guess', v: any(v.list), n };
      case 'tb': return { t: rnd(5) ? 'hit' : 'skip', n };
      case 'hand': { const m = Math.max(...v.pk.filter(p => p.card).map(p => p.card)); return { t: Math.random() * 12 > m - 2 ? 'fight' : 'fold', n }; }
      case 'dice': { const b = v.bid; if (!b) return { t: 'bid', v: { n: 1, f: any(v.cup) }, n }; const own = v.cup.filter(x => x === b.f).length, est = own + (v.sum - v.cup.length) / 6; if (b.n > est + .9 || (b.n >= v.sum && b.f === 6)) return { t: 'liar', n }; const f = v.cup.find(x => x > b.f); return { t: 'bid', v: f ? { n: b.n, f } : b.n < v.sum ? { n: b.n + 1, f: any(v.cup) } : { n: b.n, f: 6 }, n }; }
      case 'night-wolf': return { t: 'bite', v: any(v.cand).id, n };
      case 'night-doc': return { t: 'save', v: any(v.cand).id, n };
      case 'night-seer': return { t: 'look', v: any(v.cand).id, n };
    }
    return null;
  }
  return { GAMES, MAX, LEVELS, newRoom, join, act, view, tick, setOn, passHost, bot, rid };
});
