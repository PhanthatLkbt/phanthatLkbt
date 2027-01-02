/* กติกาทั้ง 8 เกม ใช้ร่วมกันทั้งเซิร์ฟเวอร์และโหมดลองกดกับบอท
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
    taboo: { n: 'คำต้องห้าม', min: 2, steps: ['คุยกัน ระวังหลุดปาก'] },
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
  const TABOO = 'จริง|เออ|กิน|หิว|ร้อน|ง่วง|เพื่อน|สวย|รัก|เงิน|งาน|นอน|มือถือ|แม่|แฟน|บ้าน|รถ|เมื่อวาน|พรุ่งนี้|วันนี้|ตอนนี้|ทำไม|อะไร|ใคร|ที่ไหน|เท่าไหร่|เก่ง|ตลก|โกหก|เล่น|ฟัง|เพลง|หนัง|ฝน|น้ำ|ข้าว|ไก่|หมู|อร่อย|เผ็ด|แพง|ถูก|ซื้อ|เหนื่อย|สนุก|เบื่อ|โอเค|ขอโทษ|ขอบคุณ|สวัสดี|เฮ้ย|โห|เดี๋ยว|แป๊บ|ก่อน|อีก|นิดนึง|เกม|ชนะ|แพ้|บอก'.split('|'); // คำต้องห้ามของแต่ละคน เจ้าตัวไม่เห็น
  const CHATS = 'ทริปที่อยากไปที่สุด|อาหารที่กินได้ทุกวัน|เรื่องหน้าแตกล่าสุด|ถ้าถูกหวย 30 ล้านจะทำอะไร|หนังหรือซีรีส์ที่ดูจบล่าสุด|งานแรกในชีวิต|ของที่ซื้อแล้วเสียดายเงิน|นิสัยแปลก ๆ ของคนในวง|วันหยุดในฝัน|เรื่องผีที่เคยเจอ|สิ่งที่กลัวที่สุด|ความสามารถลับ|ร้านโปรดแถวบ้าน|ตอนเด็กอยากเป็นอะไร|ดาราที่ชอบ|เจอกันครั้งแรกยังไง|เรื่องที่โดนแม่ดุบ่อยสุด|ถ้ามีพลังวิเศษ 1 อย่าง|เพลงที่เปิดแล้วต้องร้องตาม|สัตว์เลี้ยงในฝัน'.split('|');
  const MISSION = [
    "ขายน้ำเปล่าแก้วนี้ให้เหมือนน้ำหอมราคาแสน",
    "พูดว่า “ไม่ได้เมา” ด้วยเสียง GPS หลงทาง",
    "ทำหน้าเหมือนเห็นบิลค่าไฟบ้านเพื่อน",
    "พากย์คนข้าง ๆ หยิบของแบบนัดชิงบอลโลก",
    "ทำเสียงเปิดกระป๋องแบบสโลว์โมชัน",
    "ขอโทษเก้าอี้ที่นั่งทับมาตลอดคืน",
    "ทำหน้าถ่ายบัตรประชาชน แล้วค่อย ๆ ยิ้มแบบตัวร้าย",
    "รีวิวปลายช้อนให้เหมือนเชฟให้ดาว",
    "ประกาศข่าวด่วนว่าในวงมีคนแอบหิว",
    "ตั้งชื่อวงนี้ให้เหมือนชื่อหนังผี",
    "กล่าวรับรางวัลคนที่เนียนที่สุดในซอย",
    "ทำท่าแมวเห็นแตงกวาโดยไม่ส่งเสียง",
    "พูดชื่อเพื่อนคนหนึ่งให้เหมือนประกาศขึ้นเครื่อง",
    "ทำเสียงสตาร์ตรถที่ติดแค่ครึ่งเดียว",
    "ชวนเพื่อนไปซื้อข้าวด้วยเสียงผู้บรรยายสารคดี",
    "บอกทางไปห้องน้ำด้วยภาษามือ",
    "ตั้งฉายาให้ตัวเองแล้วให้ทั้งวงเรียกพร้อมกัน",
    "ทำท่าเหมือนกำลังตกปลาตัวใหญ่บนเก้าอี้",
    "ชมเพื่อนด้านขวาแบบอ่านโฆษณาวิทยุ",
    "ทำหน้าตอนได้ยินว่า “พรุ่งนี้ประชุมเจ็ดโมง”",
    "พูดประโยคบอกรักกับของบนโต๊ะให้จริงจังที่สุด",
    "เป็นพิธีกรเปิดตัวเพื่อนด้านซ้ายในงานประกาศรางวัล",
    "ยิ้มให้ทั้งวงเหมือนเพิ่งถูกหวยแล้วตื่น",
    "พูด “ผมมีเรื่องจะสารภาพ” แล้วบอกเมนูโปรด",
    "แสดงอาการเน็ตค้างกลางประโยค",
    "ทำเสียงแมวกำลังต่อราคาค่าเช่าห้อง",
    "ตั้งชื่อเมนูหรูให้ข้าวไข่เจียว",
    "ทำนายอนาคตจากลายแก้วน้ำให้เพื่อนหนึ่งคน",
    "ทำหน้าตอนครูบอกว่า “เก็บทุกอย่างเข้ากระเป๋า”",
    "พูดว่า “หิวข้าว” ให้เหมือนคำขู่ของตัวร้าย",
    "ทำท่าเป็นหุ่นยนต์แบตเหลือ 1%",
    "เป็นไกด์นำเที่ยวโต๊ะนี้ในหนึ่งประโยค",
    "เลียนเสียงแจ้งเตือนให้เพื่อนทายว่าแอปอะไร",
    "ทำท่าเปิดกล่องของขวัญที่ข้างในเป็นงู",
    "อ่านชื่อเกมนี้เหมือนประกวดนางงาม",
    "คิดคำขวัญประจำวงให้คล้องจองกัน"
  ];
  const DUO = [
    "คนหนึ่งขยับ อีกคนเป็นกระจกตามให้ทัน 5 วิ",
    "คนหนึ่งขายอากาศ อีกคนต่อราคาให้เหลือครึ่งเดียว",
    "คนหนึ่งเป็นหุ่นยนต์ อีกคนกดรีโมตสั่งท่า",
    "นับสามแล้วทำท่าเดียวกัน ห้ามนัดกันก่อน",
    "คนหนึ่งทำปากพูด อีกคนพากย์เสียงให้",
    "คนหนึ่งทำท่าตกปลา อีกคนเป็นปลาที่ไม่ยอมขึ้น",
    "สบตากันแล้วทำหน้าจริงจังให้ครบ 5 วิ",
    "คนหนึ่งเป็นผู้ประกาศข่าว อีกคนรายงานสดจากใต้ทะเล",
    "ตั้งชื่อวงดูโอ้แล้วพูดเปิดตัวพร้อมกัน",
    "คนหนึ่งโพสท่า อีกคนตั้งชื่อรูปให้เหมือนงานศิลปะ",
    "คนหนึ่งสั่งอาหารด้วยท่าทาง อีกคนทายเมนู",
    "คนหนึ่งเป็นนักมวย อีกคนพากย์แบบสโลว์โมชัน",
    "ชูนิ้วพร้อมกัน ลองบวกกันให้ได้ 7 โดยห้ามนัด",
    "คนหนึ่งแกล้งเน็ตค้าง อีกคนพยายามโทรกลับ",
    "คนหนึ่งทำท่าแมว อีกคนแปลภาษาแมวให้ทั้งวง",
    "นับสามแล้วชี้ของชิ้นเดียวกันบนโต๊ะโดยไม่คุยกัน"
  ];
  const POLLS = [
    ["ตีสองแล้ว เพื่อนหิว ไปไหนต่อ","ร้านข้าวต้ม","ร้านสะดวกซื้อ"],
    ["ถ้าพรุ่งนี้หยุดทั้งวง","ขึ้นดอยดูหมอก","ไปทะเลกินปู"],
    ["ใครน่ากลัวกว่ากัน","คนบอกว่าใกล้ถึง","คนบอกว่าอีกนิดเดียว"],
    ["เลือกพลังพิเศษได้หนึ่งอย่าง","อ่านใจแมว","คุยกับหมา"],
    ["ถ้าเพื่อนบอก “ถึงแล้ว”","อยู่หน้าร้าน","เพิ่งออกจากบ้าน"],
    ["ขอย้อนเวลาได้หนึ่งที","ลบแชตที่ส่งผิด","ซื้อหวยงวดที่แล้ว"],
    ["เจอผีในห้อง ใครทำอะไรก่อน","วิ่งออกจากห้อง","ถามเลขเด็ด"],
    ["ถ้าวงนี้ตั้งวงดนตรี","ดังในคืนเดียว","ทะเลาะก่อนซ้อม"],
    ["ขาดอะไรยากกว่ากัน","แอร์หน้าร้อน","เน็ตตอนนอน"],
    ["ถ้าเลือกได้ทั้งชีวิต","ไม่ต้องรถติด","ไม่ต้องต่อคิว"],
    ["เพื่อนให้เลือกของฟรีหนึ่งปี","กาแฟทุกเช้า","หมูกระทะทุกเย็น"],
    ["ทริปในกลุ่มแชตจะจบยังไง","ได้ไปจริง","ได้แค่ตั้งชื่อกลุ่ม"],
    ["ถ้าต้องติดเกาะกับเพื่อน","เลือกคนทำอาหารเก่ง","เลือกคนเล่าเรื่องเก่ง"],
    ["กะเพราไข่ดาวจานเดียว","ไข่แดงเยิ้ม","ไข่กรอบสุกทั้งใบ"],
    ["ชีวิตจริงอยากได้ปุ่มไหน","หยุดเวลา","ย้อนกลับ 10 วินาที"],
    ["ตื่นมาพร้อมสกิลใหม่","ร้องเพลงเพราะ","เต้นเก่งทุกเพลง"],
    ["ตอนเด็กกลัวอะไรมากกว่า","ผีใต้เตียง","สมุดพกถึงบ้าน"],
    ["ถ้าต้องเป็นสัตว์หนึ่งวัน","แมวบ้านคนรวย","นกบินเที่ยวฟรี"],
    ["เพื่อนพิมพ์ว่า “มีเรื่องจะเล่า”","โทรกลับเดี๋ยวนี้","รออ่านพร้อมป๊อปคอร์น"],
    ["วันหยุดที่สมบูรณ์แบบ","นอนต่อถึงเที่ยง","ออกเที่ยวตั้งแต่เช้า"],
    ["ถ้าทั้งวงไปออกรายการ","เกมโชว์ชิงเงิน","เรียลลิตี้เอาชีวิตรอด"],
    ["เลือกได้อย่างเดียวตอนนี้","ได้เงินเพิ่ม","ได้วันหยุดเพิ่ม"],
    ["ใครจะรอดในหนังซอมบี้","คนวิ่งเร็ว","คนแกล้งตายเก่ง"],
    ["ตอนไปคาราโอเกะคุณคือใคร","นักร้องนำ","แดนเซอร์หลังห้อง"],
    ["เพื่อนชวนถ่ายรูปหมู่","ขออีกสิบรูป","รูปเดียวจบ"],
    ["ถ้าหลุดเข้าไปในเกม","ขอเป็นตัวเอก","ขอเป็นเจ้าของร้าน"],
    ["นาทีนี้ควรเปิดร้านอะไร","ร้านของทอด","ร้านน้ำแข็งไส"],
    ["ระหว่างประชุมกลัวอะไรมากกว่า","เปิดไมค์ค้าง","แชร์ผิดหน้าจอ"],
    ["พรุ่งนี้ตื่นมาอยู่ไหน","ญี่ปุ่นหน้าหนาว","เกาะกลางทะเล"],
    ["เลือกเพื่อนร่วมทริป","ตากล้องมือทอง","คนหาร้านเด็ด"],
    ["แกะของขวัญเจออะไรดีกว่า","บัตรกินฟรี","ตั๋วเที่ยวฟรี"],
    ["ตอนมีคนปล่อยมุกแป้ก","หัวเราะช่วยเพื่อน","แกล้งเงียบทั้งวง"]
  ];
  // เลือกผู้รับภารกิจเมื่อเจ้าห้องกดแจกมุกหลังเฉลย
  const WHO = 'ใส่เสื้อสีดำ|ใส่แว่น|มาถึงเป็นคนสุดท้าย|แบตมือถือเหลือน้อยที่สุด|ลุกไปห้องน้ำล่าสุด|ผมยาวที่สุด|นั่งทางซ้ายของเจ้าห้อง|นั่งใกล้ประตูที่สุด|ใส่นาฬิกา|บ้านไกลที่สุด|ใส่กางเกงขาสั้น|วันเกิดใกล้จะถึงที่สุด|หัวเราะล่าสุด|แต้มรวมเยอะที่สุดตอนนี้|โสด|มีแฟนแล้ว|ตื่นสายที่สุดวันนี้'.split('|');
  const SIPCAP = 3;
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

  function newRoom(code, game) { return { code, game, ph: 'lobby', turnNo:0, v: 1, P: [], host: null, deck: {}, end: 0, turnUp: {}, mode: 'fun', pair: null, pairs: {}, card: null, finished:false, party:false, askMin: 4, level:'mixed', usedWords:new Set(), completed:0, kings: {}, done: {}, g: null, touched: Date.now() }; }
  function join(r, name, tok) {
    if (r.P.length >= MAX) throw new Error('ห้องเต็มแล้ว (20 คน)');
    let base = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 12); if (!base) throw new Error('ใส่ชื่อเล่นก่อนนะ');
    let n = base, i = 2; while (r.P.some(p => p.n === n)) n = base + ' ' + i++;
    let c = 0; while (r.P.some(p => p.c === c)) c++; // ตัวการ์ตูนประจำตัว
    const p = { c, id: rid(6), tok: tok || rid(24), n, dry: false, lastOffer:null, shield: 0, streak: 0, score: 0, wins:0, played:0, byGame:Object.fromEntries(Object.keys(GAMES).map(k=>[k,0])), on: true, in: false, gone: false };
    r.P.push(p); if (!P(r, r.host)) r.host = p.id; bump(r); return p;
  }
  function passHost(r) { const h = P(r, r.host); if (h && h.on && !h.gone) return; const q = r.P.find(p => p.on && !p.gone); if (q && q.id !== r.host) { r.host = q.id; bump(r); } }
  function setOn(r, id, on) { const p = P(r, id); if (p && p.on !== on) { p.on = on; bump(r); } }

  function phase(r, ph, sec) { r.ph = ph; if (r.g) r.g.tick = []; r.end = sec ? Date.now() + sec * 1000 : 0; r.dur = sec || 0; r.done = {}; r.turnNo = (r.turnNo || 0) + 1; bump(r); }
  const live = r => r.g.ids.filter(id => !r.g.dead.includes(id));
  const isIn = (r, id) => r.g && r.g.ids.includes(id);

  /* ก่อนเริ่มตา: คู่เวร (วงเหล้า) -> เกม */
  function ready(r) {
    const n = r.P.filter(p => p.on && !p.gone).length, G = GAMES[r.game];
    if (n < G.min) throw new Error(`เกมนี้ต้องมีอย่างน้อย ${G.min} คน`);
    if (n > (G.max || MAX)) throw new Error(`${G.n}เล่นได้สูงสุด ${G.max} คน`);
    return n;
  }

  // ใจตรงกัน · ไม่รวมในคะแนนเกมและไม่ออกการ์ดช็อต
  function openPoll(r, warmup) {
    const [q,...options]=draw(r,'poll',POLLS);
    r.card={poll:true,warmup,q,options,votes:{},teams:null};
    r.g=null;r.pair=null;
    phase(r,'card',15);
  }
  function revealPoll(r) {
    const c=r.card;
    if(r.ph!=='card'||!c?.poll||c.teams)return;
    c.teams=c.options.map((_,i)=>r.P.filter(p=>!p.gone && c.votes[p.id]===i).map(p=>p.id));
    phase(r,'card');
  }
  function pollView(r,id,pub) {
    const {q,options,warmup,votes,teams}=r.card;
    const players=r.P.filter(p=>!p.gone&&(p.on||Object.hasOwn(votes,p.id)));
    const c={poll:true,q,options,warmup,mine:votes[id]??null,total:players.length,
      count:players.filter(p=>Object.hasOwn(votes,p.id)).length};
    if(teams)c.teams=teams.map(a=>a.map(pub));
    return c;
  }
  function pickPoll(r,id,a){
    const c=r.card;
    if(r.ph!=='card'||!c?.poll||c.teams||a.n!==r.turnNo||!here(r,id)||
       ![0,1].includes(a.v)||Object.hasOwn(c.votes,id))return;
    if(Date.now()>=r.end)return revealPoll(r);
    c.votes[id]=a.v;
    if(r.P.every(p=>!p.on||p.gone||Object.hasOwn(c.votes,p.id)))return revealPoll(r);
    bump(r);
  }
  function start(r) {
    const n = ready(r);
    r.card=null;
    r.pair = null;
    if (r.mode === 'bar' && n >= 4) {
      const a = shuf(r.P.filter(p => p.on && !p.gone).map(p => p.id)).sort((x, y) => (r.pairs[x] || 0) - (r.pairs[y] || 0)).slice(0, 2);
      a.forEach(i => r.pairs[i] = (r.pairs[i] || 0) + 1); r.pair = a; r.g = null; return phase(r, 'pair', 7);
    }
    begin(r);
  }
  function begin(r) {
    ready(r);
    r.P = r.P.filter(p => !p.gone);
    const ps = r.P.filter(p => p.on), n = ps.length;
    r.P.forEach(p => p.in = ps.includes(p));
    const ids = shuf(ps.map(p => p.id)), g = r.g = { ids, tick: [], event:0, sips: {}, folds: {}, safe: [], sharp:new Set(), suspected:new Set(), awards:{}, role: {}, dead: [], votes: {}, i: 0, rounds: ROUNDS[r.game] || 1, re: false };
    if (r.pair && !r.pair.every(i => ids.includes(i))) r.pair = null;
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
    if (r.game === 'taboo') { g.hits = {}; g.k = {}; g.tw = {}; g.log = []; g.chats = shuf([...CHATS]).slice(0, 12); ids.forEach(i => { g.k[i] = 0; fresh(r, i); }); return phase(r, 'chat', r.askMin * 60); }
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
  function liar(r, id) { const g = r.g; if (!g.bid) return; const c = pool(g).filter(x => x === g.bid.f).length; g.open = { c, by: id, lose: c >= g.bid.n ? id : g.bid.by }; phase(r, 'open', 12); sips(r, [[g.open.lose, 'เสียเต๋า']]); }

  /* คำต้องห้าม: ทุกคนเห็นคำของเพื่อน แต่ไม่เห็นของตัวเอง (ดู view) */
  function fresh(r, id) { const g = r.g; let w, i = 0; do w = draw(r, 'taboo', TABOO); while (Object.values(g.tw).includes(w) && ++i < 200); g.tw[id] = w; }
  function caught(r, by, id, k) {
    const g = r.g; if (by === id || !stay(r).includes(id) || !stay(r).includes(by) || g.k[id] !== k) return; // k กันสองคนกดจับคำเดียวกันซ้ำ
    g.log.push({ id, by, w: g.tw[id], n: ++g.k[id] }); g.hits[id] = (g.hits[id] || 0) + 1; fresh(r, id);
    g.tick = g.tick.filter(x => Date.now() - x.at < 15000 && x.id !== id && !(r.pair && r.pair.includes(id) && r.pair.includes(x.id))); const had = r.P.filter(p => p.shield).map(p => p.id); g.undo = { sips: { ...g.sips }, had }; sips(r, [[id, 'พูดคำต้องห้าม']]); bump(r);
  }
  function uncaught(r, by) { const g = r.g, x = g.log[g.log.length - 1]; if (!x || !g.undo || (x.by !== by && by !== r.host)) return; g.log.pop(); g.hits[x.id]--; g.sips = g.undo.sips; g.undo.had.forEach(i => { const p = P(r, i); if (p) p.shield = 1; }); g.undo = null; g.tick = g.tick.filter(t => t.id !== x.id && !(r.pair && r.pair.includes(x.id) && r.pair.includes(t.id))); bump(r); }
  const fewest = r => { const g = r.g, a = stay(r), h = i => g.hits[i] || 0, lo = Math.min(...a.map(h)), w = a.filter(i => h(i) === lo); return w.length === a.length ? finish(r, [], 'none') : finish(r, w, 'town'); };

  // รวมสาเหตุที่เกิดพร้อมกันก่อนใช้โล่และส่งต่อให้คู่เวร
  function sips(r,list) {
    const g=r.g;
    if(r.mode!=='bar'||!g||!list.length)return;
    const reasons=new Map();
    for(const [id,why] of list){
      if(!reasons.has(id))reasons.set(id,new Set());
      reasons.get(id).add(why);
    }
    const event=++g.event, now=Date.now();
    const deal=(id,why)=>{
      const p=P(r,id);
      if(!p||p.gone||!g.ids.includes(id)||(g.sips[id]||0)>=SIPCAP)return;
      const ticket={id,event,why,at:now,n:0,kind:'shield'};
      g.tick.push(ticket);
      if(p.shield){p.shield=0;return}
      g.sips[id]=(g.sips[id]||0)+1;
      ticket.kind='sip';ticket.n=1;
      return ticket;
    };
    const hits=new Map();
    for(const [id,why] of reasons)hits.set(id,deal(id,[...why]));
    if(r.pair){
      const [a,b]=r.pair;
      for(const [from,to] of [[a,b],[b,a]]) {
        if(hits.get(from)&&!reasons.has(to))
          hits.set(to,deal(to,['คู่เวรของ '+P(r,from).n]));
      }
      if(hits.get(a)&&hits.get(b)){
        const task=draw(r,'duo',DUO);
        hits.get(a).duo=hits.get(b).duo=task;
      }
    }
    for(const t of hits.values()){
      if(!t)continue;
      t.task=t.duo||draw(r,'mission',MISSION);
      // Rapid catches in the same burst show a challenge only.
      const player=P(r,t.id);
      if(player.dry||now-(player.lastOffer??-Infinity)<60000){
        t.kind='mission';t.m=t.task;t.n=0;
      }else player.lastOffer=now;
    }
    bump(r);
  }
  function ticketAction(r,id,a){
    const g=r.g;
    if(!g||r.mode!=='bar'||a.n!==r.turnNo)return;
    const t=g.tick.find(x=>x.id===id&&x.event===a.v);
    if(!t)return;
    if(a.t==='drank')g.tick=g.tick.filter(x=>x!==t);
    else if(a.t==='pass'&&t.kind==='sip'){
      t.kind='mission';t.m=t.task;t.n=0;
    }else return;
    bump(r);
  }

  /* ไพ่ใบเดียว: ทุกคนเห็นไพ่คนอื่น แต่ไม่เห็นของตัวเอง (ดู view) */
  function hand(r) { const g = r.g, d = shuf(Array.from({ length: 24 }, (_, i) => i % 12 + 1)); g.hand = {}; g.pick = {}; g.gain = null; stay(r).forEach(i => g.hand[i] = d.pop()); phase(r, 'hand', 90); }
  function reveal(r) {
    const g = r.g, a = stay(r), F = a.filter(i => g.pick[i] === 'fight'), top = Math.max(0, ...F.map(i => g.hand[i])), W = F.filter(i => g.hand[i] === top); let pot = 0; g.gain = {};
    a.forEach(i => { const x = !F.length || W.includes(i) ? 0 : Math.min(g.chips[i], F.includes(i) ? 3 : 1); g.gain[i] = -x; pot += x; });
    W.forEach(i => g.gain[i] = Math.floor(pot / W.length)); a.forEach(i => g.chips[i] += g.gain[i]); phase(r, 'show', 12);
    const list = []; a.forEach(i => { if (F.includes(i)) { g.folds[i] = 0; if (!W.includes(i)) list.push([i, 'สู้แล้วแพ้']); } else if ((g.folds[i] = (g.folds[i] || 0) + 1) === 2) { g.folds[i] = 0; list.push([i, 'หมอบ 2 ตาติด']); } }); sips(r, list);
  }

  /* มีคนออกกลางเกมเล็ก */
  function left(r, id) {
    const g = r.g; if (stay(r).length < 2) { r.ph = 'lobby'; r.g = null; r.end = 0; return bump(r); }
    if (r.game === 'bomb') return r.ph === 'bomb' && g.hold === id ? pass(r) : undefined;
    if (r.game === 'dice') { if (r.ph === 'dice') { delete g.cup[id]; if (g.bid && (g.bid.by === id || g.bid.n > pool(g).length)) g.bid = null; diceTurn(r); } return; }
    if (r.game === 'taboo') return;
    check(r);
  }
  const SMALL = ['bomb', 'dice', 'taboo', 'poker'];

  /* ใครบ้างที่ต้องกดในช่วงนี้ */
  function need(r) {
    const g = r.g; if (!g) return [];
    const a = { reveal: () => g.ids, turn: () => [g.ids[g.i % g.ids.length]], talk: () => live(r), vote: () => live(r), night: () => live(r), ask: () => [g.ans], guess: () => g.ids.filter(i => g.role[i] === 'spy'), king: () => [g.king], bomb: () => [g.hold], dice: () => [g.cur], hand: () => g.ids }[r.ph];
    return a ? a().filter(id => !P(r, id) ? false : !P(r, id).gone) : [];
  }
  function check(r) { if (['arm', 'bomb', 'boom', 'dayend', 'dice', 'open', 'chat', 'show'].includes(r.ph)) return; // ช่วงพวกนี้เดินตามเวลา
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
      case 'card': return revealPoll(r);
      case 'pair': try { return begin(r); } catch { r.ph = 'lobby'; r.end = 0; return bump(r); }
      case 'chat': return fewest(r);
      case 'arm': return phase(r, 'bomb', FUSE[0] + Math.random() * (FUSE[1] - FUSE[0]));
      case 'bomb': g.hits[g.hold] = (g.hits[g.hold] || 0) + 1; g.n++; phase(r, 'boom', r.mode==='bar'?12:7); return sips(r, [[g.hold, 'โดนระเบิด']]);
      case 'boom': return g.n < BOMBS ? arm(r) : fewest(r);
      case 'dice': return g.bid ? liar(r, g.cur) : bid(r, g.cur, { n: 1, f: g.cup[g.cur][0] });
      case 'open': { const x = g.open.lose; if (stay(r).includes(x)) { if (--g.dice[x] < 1) return best(r, g.dice); g.cur = x; } return shake(r); }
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
    if (id) g.dead.push(id);
    // นับทุกคนที่โหวตชาวบ้านออก รวมหมาป่าด้วย ไม่งั้นใบสั่งจะบอกใบ้ว่าใครเป็นหมาป่า
    g.due = id && role !== 'wolf' ? Object.keys(g.votes).filter(v => g.votes[v] === id).map(v => [v, 'โหวตชาวบ้านออก']) : [];
    if (!over(r)) { phase(r, 'dayend', 10); sips(r, g.due); g.due = []; }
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
    g.win=ids;g.side=side;r.finished=true;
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
    if(ids.length){
      for(const id of g.ids){const p=P(r,id);if(p&&!p.gone)p.streak=ids.includes(id)?p.streak+1:0;}
      const lucky=r.party&&shuf(ids.filter(id=>{const p=P(r,id);return p&&!p.gone&&p.streak>=2&&!p.shield;}))[0]; // โล่ใหม่ตาละไม่เกิน 1 คน
      if(lucky){P(r,lucky).streak=0;g.lucky=lucky;}
    }
    phase(r,'result');
    if(!SMALL.includes(r.game)){
      const why=side==='none'?'ไม่มีใครเดาคำได้':'ฝั่งแพ้', list=[...(g.due||[]),...g.ids.filter(id=>!ids.includes(id)).map(id=>[id,why])];
      if(r.game!=='wolf')for(const [v,t] of Object.entries(g.votes))if(!hidden(g.role[v])&&!hidden(g.role[t]))list.push([v,'โหวตผิดตัว']);
      sips(r,list);
    }
    if(g.lucky)P(r,g.lucky).shield=1; // ให้หลังคิดใบสั่ง โล่ใหม่จะได้ไม่หมดไปทันที
  }

  /* พระราชา: สุ่มจากคนที่ชนะตานี้ ใครเป็นมาน้อยสุดได้ก่อน จะได้ไม่ซ้ำคนเดิม */
  const heirs = r => r.party && r.g && !r.g.king ? r.g.win.filter(i => P(r, i) && !P(r, i).gone) : [];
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
      case 'start':
        if(host && (r.ph==='lobby'||r.ph==='result') &&
           a.n===r.turnNo)start(r);
        return;
      case 'warmup':
        if(host&&r.ph==='lobby'&&a.n===r.turnNo){
          if(r.P.filter(x=>x.on&&!x.gone).length<2)throw new Error('รอเพื่อนอีกคนก่อนนะ');
          openPoll(r,true);
        }
        return;
      case 'another':
        if(host&&r.ph==='card'&&r.card?.warmup&&r.card.teams&&a.n===r.turnNo){
          if(r.P.filter(x=>x.on&&!x.gone).length<2)throw new Error('รอเพื่อนอีกคนก่อนนะ');
          openPoll(r,true);
        }
        return;
      case 'pickPoll': return pickPoll(r,id,a);
      case 'showPoll': if(host&&a.n===r.turnNo)revealPoll(r); return;
      case 'dry':
        if(typeof a.v==='boolean'&&r.mode==='bar'){
          p.dry=a.v;
          const t=g?.tick.find(x=>x.id===id&&x.kind==='sip');
          if(t&&p.dry){t.kind='mission';t.m=t.task;t.n=0}
          bump(r);
        }
        return;
      case 'mode': if (host && r.party && r.ph === 'lobby' && (a.v === 'fun' || a.v === 'bar')) { r.mode = a.v; r.pair = null; bump(r); } return;
      case 'drank': case 'pass': return ticketAction(r,id,a);
      case 'shield': if (g && r.ph === 'king' && p.shield && id !== g.king && isIn(r, id)) { p.shield = 0; g.safe.push(id); bump(r); } return;
      case 'catch': if (g && r.ph === 'chat' && a.v) caught(r, id, a.v.id, a.v.k); return;
      case 'uncatch': if (g && r.ph === 'chat') uncaught(r, id); return;
      case 'king': if (host && r.ph === 'result' && a.n===r.turnNo) crown(r); return;
      case 'level': if(host && r.ph==='lobby' && r.game==='word' && Object.hasOwn(LEVELS,a.v) && typeof a.v==='string'){r.level=a.v;bump(r);} return;
      case 'time': if (host && r.ph==='lobby' && (r.game==='word' || r.game==='taboo') && TIMES.includes(a.v)) { r.askMin = a.v; bump(r); } return; // มีผลตาถัดไป
      case 'party':
        if(host&&r.finished&&['result','lobby'].includes(r.ph)&&a.n===r.turnNo&&typeof a.v==='boolean'){
          r.party=a.v;
          if(!r.party){r.mode='fun';r.pair=null;if(g)g.reward=null}
          bump(r);
        }
        return;
      case 'reward':
        if(host&&r.party&&r.ph==='result'&&a.n===r.turnNo&&!g.reward){
          g.reward={who:draw(r,'who',WHO),what:draw(r,'mission',MISSION)};bump(r);
        }
        return;
      case 'lobby': if (host&&a.n===r.turnNo) { r.pair=null;r.card=null;r.g=null;phase(r,'lobby'); } return;
      case 'kick': if (host && a.v !== id && r.ph === 'lobby') { r.P = r.P.filter(x => x.id !== a.v); bump(r); } return;
      case 'force': if (host && g && r.ph !== 'result' && a.n === r.turnNo) r.ph === 'bomb' ? pass(r) : next(r); return;
      case 'leave': p.gone = true; p.on = false; if (!g || r.ph === 'lobby' || r.ph === 'result' || !isIn(r, id)) r.P = r.P.filter(x => x !== p); bump(r); passHost(r); if (g && r.ph !== 'result' && r.ph !== 'lobby') { if (!r.P.some(x => x.in && !x.gone)) { r.ph = 'lobby'; r.g = null; } else if (SMALL.includes(r.game) && r.ph !== 'king') left(r, id); else check(r); } return;
    }
    if (!must || a.n !== r.turnNo) return; // กันกดซ้ำหรือกดค้างจากหน้าก่อน
    if (a.t === 'ok' && ['reveal', 'turn', 'talk', 'king'].includes(r.ph)) return done();
    if (r.ph === 'dice') { if (a.t === 'bid') bid(r, id, a.v); if (a.t === 'liar') liar(r, id); return; }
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
        ...(r.ph==='result'&&g&&g.awards[p.id]?g.awards[p.id]:{}), on: p.on, sh: !!p.shield, h: p.id === r.host, dead: !!g && g.dead.includes(p.id) })), todo: null };
    o.completed=r.completed; o.level=r.level;
    o.party=r.party;o.finished=r.finished; o.askMin = r.askMin; o.times = TIMES;
    o.mode = r.mode; o.me.dry=me.dry; o.me.shield = !!me.shield; o.cap = SIPCAP;
    if (r.pair && (g || r.ph === 'pair')) o.pair = r.pair.map(pub);
    if (r.ph === 'card') o.card = r.card.poll ? pollView(r,id,pub) : r.card;
    if (!g) return o;
    if(g.tick.length)o.tick=g.tick.filter(t=>P(r,t.id)&&!P(r,t.id).gone).map(t=>t.id===id?
      {...pub(id),kind:t.kind,k:t.n,why:t.why,m:t.m,event:t.event,duo:!!t.duo}:
      {...pub(t.id),kind:t.kind==='shield'?'shield':'card'});
    if (g.safe.length) o.safe = g.safe.map(pub);
    if (g.lucky && r.ph === 'result') o.lucky = pub(g.lucky);
    if (g.king) o.king = pub(g.king);
    if (r.ph === 'king') o.pool = g.pool.map(pub);
    if (r.ph === 'result'){o.heirs=heirs(r).length;if(g.reward)o.reward=g.reward;}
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
      const end = r.ph === 'result' || r.ph === 'king';
      o.tb = { w: stay(r).map(i => ({ ...pub(i), w: i === id && !end ? null : g.tw[i], k: g.k[i], hits: g.hits[i] || 0 })), log: g.log.slice(-1).map(x => ({ who: pub(x.id), by: pub(x.by), w: x.w, n: g.log.length })), undo: !!g.undo };
      o.chats = g.chats; o.dur = r.dur;
    }
    if (r.game === 'poker') {
      const open = r.ph === 'show' || r.ph === 'result' || r.ph === 'king';
      o.pk = stay(r).map(i => ({ ...pub(i), chips: g.chips[i], card: open || i !== id ? g.hand[i] : null, done: !!g.pick[i], ...(open ? { pick: g.pick[i] || 'fold', gain: g.gain[i] } : {}) })); o.rn = g.rn + 1; o.hands = HANDS;
    }
    if (r.game === 'bomb') { o.topic = g.topic; o.hold = pub(g.hold); o.nx = pub(after(r)); o.bn = g.n; o.bt = BOMBS; if (r.ph === 'result') o.hits = g.ids.filter(i => g.hits[i]).map(i => ({ ...pub(i), x: g.hits[i] })); }
    if (r.ph === 'ask') { o.ans = pub(g.ans); }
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
      const bad = { duck: 'odd', spy: 'spy', word: 'lead', wolf: 'wolf' }[r.game]; o.bad = ['dice', 'poker', 'taboo'].includes(r.game) ? g.win.slice(0, 6).map(pub) : r.game === 'bomb' ? g.ids.filter(i => g.hits[i]).map(pub) : g.ids.filter(i => g.role[i] === bad).map(pub);
      o.w = g.w; o.place = g.place; o.word = g.word; o.said = g.said || null; o.ansN = g.ans ? pub(g.ans).n : null; o.solved = !!g.solved;
      if (r.game === 'wolf') o.sp = g.ids.filter(i => ['doc', 'seer'].includes(g.role[i])).map(i => pub(i).n + ' ' + ROLE[g.role[i]]);
      const c = {}; Object.values(g.votes).forEach(t => c[t] = (c[t] || 0) + 1); o.tally = Object.entries(c).sort((a, b) => b[1] - a[1]).map(([i, n]) => [pub(i).n, n]);
    }
    return o;
  }

  /* บอทสำหรับโหมดลองกดคนเดียว */
  function bot(v) {
    const n = v.no, any = a => a[rnd(a.length)];
    if (v.ph==='card' && v.card?.poll && !v.card.teams && v.card.mine==null)return {t:'pickPoll',v:rnd(2),n};
    if (v.ph === 'chat') { const x = any(v.tb.w.filter(p => p.w)); return x && !rnd(700) ? { t: 'catch', v: { id: x.id, k: x.k }, n } : null; }
    switch (v.todo) {
      case 'reveal': case 'turn': case 'talk': case 'king': case 'bomb': case 'night-vil': case 'night-saw': return { t: 'ok', n };
      case 'vote': return { t: 'vote', v: any(v.cand).id, n };
      case 'ask': return { t: 'solved', n };
      case 'guess': return { t: 'guess', v: any(v.list), n };
      case 'hand': { const m = Math.max(...v.pk.filter(p => p.card).map(p => p.card)); return { t: Math.random() * 12 > m - 2 ? 'fight' : 'fold', n }; }
      case 'dice': { const b = v.bid; if (!b) return { t: 'bid', v: { n: 1, f: any(v.cup) }, n }; const own = v.cup.filter(x => x === b.f).length, est = own + (v.sum - v.cup.length) / 6; if (b.n > est + .9 || (b.n >= v.sum && b.f === 6)) return { t: 'liar', n }; const f = v.cup.find(x => x > b.f); return { t: 'bid', v: f ? { n: b.n, f } : b.n < v.sum ? { n: b.n + 1, f: any(v.cup) } : { n: b.n, f: 6 }, n }; }
      case 'night-wolf': return { t: 'bite', v: any(v.cand).id, n };
      case 'night-doc': return { t: 'save', v: any(v.cand).id, n };
      case 'night-seer': return { t: 'look', v: any(v.cand).id, n };
    }
    return null;
  }
  // Only the local rehearsal uses scripted speech. Real room views never include these data.
  const rehearsals=[
    ['ทะเล','เค็ม คลื่น ทราย ฟ้า ปู ร้อน เรือ ลม ปะการัง เกาะ หอย กว้าง แดด เกาะแก่ง แว่น ดำน้ำ ปลา ครีม ชายฝั่ง เรือใบ','น้ำตก','เย็น หิน ป่า ลื่น สูง ไหล'],
    ['หมูกระทะ','ควัน ย่าง ร้อน เตา คีบ เพื่อน ดึก มัน บุฟเฟต์ น้ำจิ้ม ไฟ หอม อิ่ม ลวก สามชั้น ถ่าน เตาถ่าน รวมวง ย่างไฟ ถาด','ชาบู','จุ่ม ต้ม ซุป หม้อ เดือด ผัก'],
    ['รถไฟฟ้า','ราง สถานี เร็ว บัตร แน่น ต่อแถว ประตู สูง รีบ เย็น เมือง เช้า บันได ทางออก เสา ปลายทาง ห้าง ตั๋ว พนักงาน ประกาศ','รถเมล์','ถนน ป้าย เหรียญ เบรก กระเป๋า ตั๋ว'],
    ['โรงหนัง','มืด จอ ป๊อปคอร์น เย็น ตั๋ว เสียง นั่ง คู่ ตัวอย่าง โฆษณา รอบ บันเทิง พากย์ ตื่นเต้น ผู้กำกับ โปสเตอร์ ขนม แถว นักแสดง เบาะ','โรงละคร','เวที ม่าน สด ปรบมือ แสดง ฉาก'],
    ['ยุง','คัน ตบ บิน เลือด มุ้ง ลาย หู เล็ก กลางคืน กัด สวน บวม รำคาญ ตุ่ม ฝน ตาข่าย ไข้ นอน จาง ปีก','แมลงสาบ','ครัว ท่อ วิ่ง น้ำตาล หนวด กรี๊ด'],
    ['ฟุตบอล','ประตู หญ้า เตะ สนาม วิ่ง แฟน เชียร์ ทีม กรรมการ เสื้อ แชมป์ ล้ำหน้า ถุงมือ ลีก เสา หัว จุดโทษ รองเท้า โค้ช ลูกกลม','บาสเกตบอล','ห่วง เด้ง สูง ชู้ต กระโดด แป้น']
  ];
  const interviews=[
    ['สนามบิน','กระเป๋าลาก','เสียงประกาศ','ต้องเผื่อเวลา','เป็นแถวยาว','ดูก่อนว่าไปช่องไหน','มีคนมารับ'],
    ['โรงหนัง','ของกินเล่น','เสียงดังเป็นช่วง ๆ','มักมากับเพื่อน','มืดมาก','ต้องดูรอบ','ซื้อตั๋วก่อน'],
    ['ชายหาด','แว่นกันแดด','เสียงลม','ชอบมาตอนเย็น','เดินเท้าเปล่าได้','พกร่มมาด้วย','ถ่ายรูปตอนเย็น'],
    ['โรงเรียน','กระเป๋าเป้','เสียงกริ่ง','ต้องมาแต่เช้า','มีคนใส่ชุดเหมือนกัน','มาวันธรรมดา','เจอเพื่อนทุกวัน']
  ];
  const prompts=['มาที่นี่พกอะไรมา','ได้ยินเสียงอะไร','ปกติมาที่นี่ตอนไหนหรือมากับใคร','ที่นี่เป็นยังไง','ต้องเตรียมตัวยังไง','มาถึงแล้วทำอะไร'];
  const trainingTopics=[
    ['ผลไม้','ส้ม แตงโม องุ่น ลำไย มะละกอ ชมพู่ ทุเรียน สับปะรด ลิ้นจี่ มังคุด มะม่วง เงาะ'],
    ['ของในครัว','จาน ตะหลิว มีด ส้อม เขียง ทัพพี ชาม หม้อ แก้ว ถาด กระทะ เตา'],
    ['สัตว์ 4 ขา','หมา แมว เสือ สิงโต ช้าง ม้า กระต่าย หมู วัว แพะ กวาง ม้าลาย']
  ];
  function setupRehearsal(r,g,me){
    if(r.game==='duck'){
      const [a,ca,b,cb]=draw(r,'practicePairs',rehearsals);
      g.w=[a,b];g.cues={};
      for(const [role,words] of [['main',ca],['odd',cb]]){
        const hints=shuf(words.split(' ')), ids=g.ids.filter(i=>g.role[i]===role&&i!==me);
        ids.forEach((id,i)=>g.cues[id]=[hints[i],hints[(i+ids.length)%hints.length]]);
      }
    }
    if(r.game==='spy'){
      const [place,...answers]=draw(r,'practicePlaces',interviews);
      if(!g.list.includes(place))g.list[g.list.indexOf(g.place)]=place;
      g.place=place;g.list=shuf(g.list);
      g.answers=answers;
    }
    if(r.game==='bomb')g.hold=me;
  }
  function dialogue(r,v){
    const g=r.g;
    if(!g)return;
    if(v.ph==='bomb'&&!v.todo)v.line=v.hold.n+' พูดว่า “'+g.examples[(r.turnNo-g.startTurn)%g.examples.length]+'”';
    if(v.ph==='ask')v.line='ตัวอย่างคำถามจากบอท “ของสิ่งนี้เจอในบ้านได้ไหม?”';
    if(v.ph==='chat'&&!v.tb.log.length){
      const other=v.tb.w.find(x=>x.id!==v.me.id);
      if(other)v.line=other.n+' พูดว่า “'+other.w+'” ลองแตะชื่อแล้วกดจับ';
    }
    if(v.ph==='talk'&&v.game==='wolf'&&v.todo){
      const friends=g.ids.filter(i=>i!==v.me.id&&!g.dead.includes(i));
      if(friends.length>1)v.line=P(r,friends[0]).n+' ถาม “'+P(r,friends[1]).n+' เมื่อคืนเงียบจัง สงสัยใครอยู่?”';
    }
    if(!['talk','turn','vote'].includes(v.ph)||!['duck','spy'].includes(v.game))return;
    v.lines=[];
    const n=g.ids.length;
    for(let i=0;i<=Math.min(g.i,n*2-1);i++){
      const id=g.ids[i%n],who=P(r,id).n,rd=Math.floor(i/n);
      if(v.game==='duck'){
        if(id!==v.me.id)v.lines.push({who,text:g.cues[id][rd],round:rd+1});
      }else{
        const to=g.ids[(i+1+rd)%n],j=(i+rd)%prompts.length;
        const reply=to===v.me.id?'ลองตอบเองโดยไม่บอกสถานที่':g.role[to]==='spy'?
          ['แล้วแต่วันนะ','จำไม่ค่อยได้','ไปกับเพื่อนบ้าง'][i%3]:g.answers[j];
        v.lines.push({who:who+' ถาม '+P(r,to).n,text:prompts[j]+'?',reply,round:rd+1});
      }
    }
    if(v.ph==='turn'&&(v.game==='spy'||!v.todo))v.line=v.lines.at(-1);
  }
  // Private, in-memory table. No room code, API requests or shared session.
  function practice(name='ผู้เล่น',game='bomb') {
    const r=newRoom('',game), me=join(r,name);
    for(const n of 'โอ๊ต มิ้นท์ บอส แพรว เจมส์ ฝน นัท ปอ เบียร์ ออม ตูน'.split(' '))join(r,n);
    const all=r.P.slice(), pending=new Map();
    let size=game==='duck'?4:game==='spy'?6:game==='bomb'?3:12,turn=-1,chatAt=0;
    let active;
    function prepare(){
      if(active!==r.g&&r.g){active=r.g;setupRehearsal(r,r.g,me.id)}
      if(r.ph==='arm'&&active.armNo!==r.turnNo){
        active.armNo=r.turnNo;r.end=Math.min(r.end,Date.now()+3000);
        const [topic,examples]=draw(r,'practiceBomb',trainingTopics);
        active.topic=topic;active.examples=shuf(examples.split(' '));active.startTurn=r.turnNo+1;
      }
      if(r.ph==='bomb')r.end=Math.min(r.end,Date.now()+9000);
    }
    function resize(){
      r.P=all.slice(0,Math.min(size,GAMES[r.game].max||MAX));
      bump(r);
    }
    resize();
    const read=()=>{prepare();const v=view(r,me.id);dialogue(r,v);return v};
    function play(a){
      if(a.n!==r.turnNo||a.t==='kick'||a.t==='leave')return;
      prepare();
      if(a.t==='lesson'&&r.ph==='lobby'&&['duck','spy','bomb'].includes(a.v)){
        size={duck:4,spy:6,bomb:3}[a.v];act(r,me.id,{...a,t:'game'});resize();return;
      }
      if(a.t==='size'&&r.ph==='lobby'&&[2,3,4,6,8,12].includes(a.v)&&a.v>=GAMES[r.game].min&&a.v<=(GAMES[r.game].max||MAX)){
        size=a.v;resize();return;
      }
      if(a.t==='slip'&&r.ph==='chat'){
        const observer=r.P[1], target=view(r,observer.id).tb.w.find(x=>x.id===me.id);
        act(r,observer.id,{t:'catch',v:{id:me.id,k:target.k},n:r.turnNo});return;
      }
      if(a.t==='advance'){
        if(['pair','arm','boom','show','open','dayend','chat'].includes(r.ph))tick(r,r.end);
        else if(r.ph==='turn'&&!read().todo){
          while(r.ph==='turn'&&!read().todo)next(r);
        }else if(r.ph==='ask'&&!read().todo)act(r,r.g.ans,{t:'solved',n:r.turnNo});
        return;
      }
      act(r,me.id,a);
      if(a.t==='game'&&r.ph==='lobby'){
        size=Math.max(size,GAMES[r.game].min);
        resize();
      }
    }
    function step(now){
      prepare();tick(r,now);prepare();
      if(['lobby','result'].includes(r.ph)||(r.ph==='card'&&(!r.card.poll||r.card.teams)))return;
      if(turn!==r.turnNo){
        turn=r.turnNo;pending.clear();chatAt=now+8500}
      if(r.ph==='chat'){
        if(now<chatAt||r.g.tick.some(x=>x.id===me.id))return;
        chatAt=now+8500;
        const by=r.P[1], others=view(r,by.id).tb.w.filter(p=>p.w);
        const target=others[rnd(others.length)];
        act(r,by.id,{t:'catch',v:{id:target.id,k:target.k},n:turn});return;
      }
      // Hold the discussion until the human player is ready.
      if(r.ph==='talk'&&read().todo)return;
      const wait=({turn:r.game==="spy"?3400:2050,talk:400,ask:8000,king:3000,bomb:850,dice:950,hand:1200,card:1600})[r.ph]||750;
      for(const p of r.P.slice(1)){
        if(r.turnNo!==turn)break;
        const v=view(r,p.id);
        if(!v.todo&&r.ph!=='card')continue;
        const key=p.id+'/'+v.todo;
        if(!pending.has(key))pending.set(key,now+wait*(1+Math.random()));
        if(now<pending.get(key))continue;
        const a=bot(v);
        if(a)act(r,p.id,a);
      }
    }
    return {read,play,step,get version(){return r.v}};
  }

  // Preview from the same decks without giving a player a penalty.
  function missionPreview(){
    const deck={};
    return duo=>draw({deck},duo?'duo':'mission',duo?DUO:MISSION);
  }
  return { practice, missionPreview, GAMES, MAX, LEVELS, newRoom, join, act, view, tick, setOn, passHost, bot, rid };
});
