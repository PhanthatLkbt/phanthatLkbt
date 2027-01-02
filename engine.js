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
    taboo: { n: 'คำต้องห้าม', min: 2, steps: ['คุยกัน ระวังหลุดปาก', '30 วิสุดท้าย'] },
    dice: { n: 'เต๋าโกหก', min: 2, max: 8, steps: ['คุยโว', 'เปิดเต๋า'] },
    poker: { n: 'ไพ่ใบเดียว', min: 2, steps: ['สู้หรือหมอบ', 'เปิดไพ่'] },
  };
  const MAX = 20;
  const BOMBS = 3, FUSE = [[22, 50], [16, 40], [10, 28]]; // ระเบิดเวลา: แต่ละลูกสุ่มบึ้มในกี่วินาที ลูกหลังสั้นลง
  const HEARTS = 3, HELL = 30; // คำต้องห้าม: หัวใจคนละกี่ดวง และกี่วินาทีสุดท้ายที่เสียทีละ 2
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
  /* คำสั่งพระราชา  {A} {B} = คนที่พระราชาเลือก, {โดน} = โทษตามโหมด
     k = คำสั่งที่เกมจัดการให้เองในตาหน้า, next = มีผลจนจบตาหน้า, bar = เฉพาะวงเหล้า, fun = เฉพาะโหมดไม่ดื่ม */
  const ORDERS = [
    { k: 'mirror', next: 1, bar: 1, t: 'ตาหน้า การ์ดป้องกันกลายเป็นการ์ดสะท้อน ใครใช้ เลือกคนดื่มแทนได้' },
    { k: 'buddy', next: 1, bar: 1, pick: 2, t: 'บัดดี้นรก! ตาหน้า {A} กับ {B} ใครโดน อีกคนโดนด้วย' },
    { k: 'nocard', next: 1, bar: 1, t: 'ตาหน้าห้ามใช้การ์ดป้องกัน ใครโดนคือโดน' },
    { next: 1, t: 'จนจบตาหน้า ใครพูดคำว่า “ไม่” {โดน}' },
    { next: 1, t: 'จนจบตาหน้า ห้ามเรียกชื่อกัน ใครหลุดเรียกชื่อ {โดน}' },
    { next: 1, t: 'จนจบตาหน้า ห้ามพูดภาษาอังกฤษ ใครหลุด {โดน}' },
    { next: 1, t: 'จนจบตาหน้า ห้ามชี้นิ้วใส่กัน ใครชี้ {โดน}' },
    { next: 1, t: 'จนจบตาหน้า ห้ามพูดคำหยาบ ใครหลุด {โดน}' },
    { next: 1, pick: 1, t: 'จนจบตาหน้า {A} ต้องเรียกพระราชาว่า “ฝ่าบาท” ทุกครั้ง ลืมเมื่อไหร่ {โดน}' },
    { next: 1, pick: 2, t: 'จนจบตาหน้า {A} กับ {B} สลับชื่อกัน ใครเรียกผิด {โดน}' },
    { pick: 2, t: '{A} กับ {B} จ้องตากัน 20 วินาที ใครหลุดขำก่อน {โดน}' },
    { pick: 2, t: '{A} กับ {B} เป่ายิ้งฉุบตาเดียว คนแพ้ {โดน}' },
    { pick: 2, t: '{A} กับ {B} แฉวีรกรรมกันคนละเรื่อง วงตัดสิน ใครเบากว่า {โดน}' },
    { pick: 1, t: '{A} ตอบความจริงที่พระราชาถาม 1 ข้อ ไม่ตอบ {โดน}' },
    { pick: 1, t: '{A} เปิดรูปล่าสุดในเครื่องให้วงดู ไม่กล้า {โดน}' },
    { pick: 1, t: '{A} บอกว่าใครในวงโกหกเก่งที่สุด พร้อมเหตุผล ไม่กล้า {โดน}' },
    { pick: 1, t: '{A} เล่าเรื่องที่ไม่เคยบอกวงนี้ 1 เรื่อง ไม่มี {โดน}' },
    { pick: 1, t: '{A} ทำให้พระราชาขำใน 15 วินาที ไม่ขำ {โดน}' },
    { t: 'นับสามแล้วชี้คนที่น่าจะเมาก่อนเพื่อน ใครโดนชี้เยอะสุด {โดน}', bar: 1 },
    { t: 'นับสามแล้วชี้คนที่เนียนที่สุดในวง ใครโดนชี้เยอะสุด {โดน}' },
    { t: 'แตะจมูกเดี๋ยวนี้! คนสุดท้าย {โดน}' },
    { t: 'นับสามแล้วชู 1 หรือ 2 นิ้ว ฝั่งที่คนน้อยกว่า {โดน}' },
    { t: 'ไล่นับ 1 ถึง 21 ห้ามพูดเลขที่มี 3 ให้ปรบมือแทน ใครพลาดคนแรก {โดน}' },
    { t: 'ไล่บอกยี่ห้อเบียร์คนละชื่อ ใครซ้ำหรือคิดไม่ออก {โดน}', bar: 1 },
    { t: 'ทุกคนห้ามยิ้ม 30 วินาที ใครยิ้มก่อน {โดน}' },
  ];
  const fits = (o, mode, others) => (mode === 'fun' ? !o.bar : !o.fun) && (o.pick || 0) <= others;
  // เด็กน้อย: จบเกมสุ่มคนแพ้ 1 คน / ขี้เมา: จบเกมคนแพ้ทุกคน / ปีศาจร้าย: ทุกครั้งที่พลาด
  const GOALS = [5, 8, 12, 0]; // คืนนี้เล่นกี่เกม 0 = เล่นเรื่อย ๆ
  const MODES = { fun: 'ไม่ดื่ม', kid: 'เด็กน้อย', tipsy: 'ขี้เมา', devil: 'ปีศาจร้าย' };
  const REST = 60000; // เพิ่งโดนไปไม่ถึง 1 นาที รอบนี้พัก
  const SIPCAP = 3; // ไม่เกินกี่ช็อตต่อคนต่อเกม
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

  function newRoom(code, game) { return { code, game, ph: 'lobby', turnNo:0, v: 1, P: [], host: null, deck: {}, end: 0, turnUp: {}, mode: 'fun', rule: null, drunk: {}, goal: 5, fin: null, finished:false, askMin: 4, level:'mixed', usedWords:new Set(), completed:0, kings: {}, done: {}, g: null, touched: Date.now() }; }
  function join(r, name, tok) {
    if (r.P.length >= MAX) throw new Error('ห้องเต็มแล้ว (20 คน)');
    let base = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 12); if (!base) throw new Error('ใส่ชื่อเล่นก่อนนะ');
    let n = base, i = 2; while (r.P.some(p => p.n === n)) n = base + ' ' + i++;
    let c = 0; while (r.P.some(p => p.c === c)) c++; // ตัวการ์ตูนประจำตัว
    const p = { c, id: rid(6), tok: tok || rid(24), n, dry: false, last: 0, head: 0, shield: 0, streak: 0, score: 0, wins:0, played:0, byGame:Object.fromEntries(Object.keys(GAMES).map(k=>[k,0])), on: true, in: false, gone: false };
    if (r.completed > 0 && r.P.length) p.score = p.head = Math.min(...r.P.map(x => x.score)); // มาทีหลังเริ่มเท่าคนแต้มน้อยสุด
    r.P.push(p); if (!P(r, r.host)) r.host = p.id; bump(r); return p;
  }
  function passHost(r) { const h = P(r, r.host); if (h && h.on && !h.gone) return; const q = r.P.find(p => p.on && !p.gone); if (q && q.id !== r.host) { r.host = q.id; bump(r); } }
  function setOn(r, id, on) { const p = P(r, id); if (p && p.on !== on) { p.on = on; bump(r); } }

  function phase(r, ph, sec) { r.ph = ph; if (r.g) r.g.tick = []; r.end = sec ? Date.now() + sec * 1000 : 0; r.dur = sec || 0; r.done = {}; r.turnNo = (r.turnNo || 0) + 1; bump(r); }
  const live = r => r.g.ids.filter(id => !r.g.dead.includes(id));
  const isIn = (r, id) => r.g && r.g.ids.includes(id);

  function ready(r) {
    const n = r.P.filter(p => p.on && !p.gone).length, G = GAMES[r.game];
    if (n < G.min) throw new Error(`เกมนี้ต้องมีอย่างน้อย ${G.min} คน`);
    if (n > (G.max || MAX)) throw new Error(`${G.n}เล่นได้สูงสุด ${G.max} คน`);
    return n;
  }

  const nightOver = r => r.goal > 0 && r.completed >= r.goal; // ครบเกมที่ตั้งไว้แล้ว
  const lastGame = r => r.goal > 0 && r.completed === r.goal - 1;
  // ค่าหัว: ที่ 1 ต้องมีคนเดียวและมีแต้มแล้ว เล่น 3 คนขึ้นไป
  function leader(r) { const a = r.P.filter(p => !p.gone), top = Math.max(...a.map(p => p.score)), w = a.filter(p => p.score === top); return r.completed > 0 && a.length > 2 && top > 0 && w.length === 1 ? w[0].id : null; }
  function start(r) {
    if (nightOver(r)) throw new Error(`ครบ ${r.goal} เกมแล้ว กดดูผลจบคืน หรือเพิ่มจำนวนเกม`);
    ready(r);
    r.P = r.P.filter(p => !p.gone);
    const ps = r.P.filter(p => p.on), n = ps.length;
    r.P.forEach(p => p.in = ps.includes(p));
    const ids = shuf(ps.map(p => p.id)), g = r.g = { ids, tick: [], event:0, sips: {}, folds: {}, safe: [], rule: r.rule, lose: [], lucky: [], final: lastGame(r), boss: null, sharp:new Set(), suspected:new Set(), awards:{}, role: {}, dead: [], votes: {}, i: 0, rounds: ROUNDS[r.game] || 1, re: false };
    const top = leader(r); if (ids.includes(top) && n > 2) g.boss = top;
    r.rule = null; if (g.rule && (g.rule.ids || []).some(i => !ids.includes(i))) g.rule = null; // คนในคำสั่งไม่ได้เล่นตานี้
    const rest = shuf([...ids]), give = (role, k) => { for (let i = 0; i < k; i++) g.role[rest.pop()] = role; };
    if (r.game === 'duck') { const d = draw(r, 'duck', PAIRS); g.w = rnd(2) ? d : [d[1], d[0]]; give('odd', n <= 6 ? 1 : n <= 12 ? 2 : 3); give('main', rest.length); }
    if (r.game === 'spy') { g.place = draw(r, 'spy', PLACES); g.list = shuf([g.place, ...shuf(PLACES.filter(x => x !== g.place)).slice(0, 15)]); g.mis = {}; const m = shuf([...MISSIONS]); ids.forEach((id, i) => g.mis[id] = [m[i % m.length], m[(i + 7) % m.length]]); give('spy', 1); give('local', rest.length); }
    if (r.game === 'word') {
      [g.cat, g.word] = nextWord(r);
      rest.sort((a, b) => (r.turnUp[b] || 0) - (r.turnUp[a] || 0)); g.ans = rest[rest.length - 1]; r.turnUp[g.ans] = (r.turnUp[g.ans] || 0) + 1; give('ans', 1); shuf(rest);
      give('lead', n <= 8 ? 1 : 2); give('guess', rest.length);
    }
    if (r.game === 'wolf') { give('wolf', n <= 6 ? 1 : n <= 10 ? 2 : n <= 14 ? 3 : 4); give('doc', 1); give('seer', 1); give('vil', rest.length); g.day = 0; g.saw = []; }
    if (r.game === 'bomb') { g.hp = Object.fromEntries(ids.map(i => [i, n === 2 ? 2 : 1])); g.back = {}; g.hold = ids[0]; g.hits = {}; g.n = 0; return arm(r); }
    if (r.game === 'dice') { const k = n === 2 ? 5 : n <= 4 ? 4 : 3; g.dice = Object.fromEntries(ids.map(i => [i, k])); g.cur = ids[0]; return shake(r); }
    if (r.game === 'taboo') { g.hits = {}; g.hell = false; g.k = {}; g.tw = {}; g.log = []; g.chats = shuf([...CHATS]).slice(0, 12); ids.forEach(i => { g.k[i] = 0; fresh(r, i); }); return phase(r, 'chat', r.askMin * 60); }
    if (r.game === 'poker') { g.chips = Object.fromEntries(ids.map(i => [i, CHIPS])); g.rn = 0; return hand(r); }
    phase(r, 'reveal');
  }

  /* ระเบิดเวลา: เวลาบึ้มเป็นความลับ ห้ามส่งให้ผู้เล่น (ดู left ใน view) */
  function arm(r) { const g = r.g; g.topic = draw(r, 'bomb', TOPICS); g.hot = false; g.prev = null; if (!here(r, g.hold) || !g.hp[g.hold]) g.hold = after(r); phase(r, 'arm', 7); }
  const here = (r, id) => { const p = P(r, id); return p && p.on && !p.gone; };
  const alive = r => stay(r).filter(i => r.g.hp[i] > 0);
  const bombs = r => r.g.ids.length === 2 ? BOMBS : Math.min(BOMBS, r.g.ids.length - 1);
  function after(r) { const a = r.g.ids, i = a.indexOf(r.g.hold); for (let k = 1; k < a.length; k++) { const x = a[(i + k) % a.length]; if (here(r, x) && r.g.hp[x] > 0) return x; } return r.g.hold; }
  function pass(r, to) { const g = r.g, from = g.hold; g.hold = to || after(r); g.prev = from; r.done = {}; r.turnNo++; bump(r); }
  // สวนกลับ: คนละครั้งต่อเกม ต้องเหลืออย่างน้อย 3 คน ไม่งั้นส่งต่อก็คือส่งกลับอยู่แล้ว
  const canBack = r => { const g = r.g; return !g.back[g.hold] && g.prev && g.prev !== g.hold && alive(r).length > 2 && g.hp[g.prev] > 0 && here(r, g.prev); };
  function light(r) { const [a, b] = FUSE[Math.min(r.g.n, FUSE.length - 1)]; phase(r, 'bomb', a + Math.random() * (b - a)); r.g.hotAt = Date.now() + a * 1000; }
  function defused(r) { const w = alive(r); finish(r, w, w.length ? 'town' : 'none', stay(r).filter(i => !w.includes(i))); }

  const stay = r => r.g.ids.filter(i => P(r, i) && !P(r, i).gone);
  /* เกมเล็กแบ่ง 3 กลุ่ม: ชนะ +3, รอด +1, แพ้ 0  ถ้าเท่ากันหมดถือว่าเสมอ */
  function rank(r, m) { const a = stay(r), top = Math.max(...a.map(i => m[i])), low = Math.min(...a.map(i => m[i])); return top === low ? finish(r, [], 'none') : finish(r, a.filter(i => m[i] === top), 'town', a.filter(i => m[i] === low)); }

  /* เต๋าโกหก: เต๋าของแต่ละคนเป็นความลับจนกว่าจะเปิด */
  function shake(r) { const g = r.g; g.cup = {}; stay(r).forEach(i => g.cup[i] = Array.from({ length: g.dice[i] }, () => 1 + rnd(6)).sort()); g.bid = null; g.open = null; diceTurn(r); }
  const pool = g => Object.values(g.cup).flat();
  const least = g => Math.max(1, Math.floor(pool(g).length / 6)); // คนแรกเริ่มที่ค่าเฉลี่ย จะได้ลุ้นตั้งแต่ต้น
  const higher = (b, n, f) => !b || n > b.n || (n === b.n && f > b.f);
  function diceTurn(r) { if (!stay(r).includes(r.g.cur)) r.g.cur = afterDice(r, r.g.cur); phase(r, 'dice', here(r, r.g.cur) ? 60 : 6); }
  function afterDice(r, id) { const a = r.g.ids, i = a.indexOf(id), s = stay(r); for (let k = 1; k <= a.length; k++) if (s.includes(a[(i + k) % a.length])) return a[(i + k) % a.length]; }
  function bid(r, id, v) {
    const g = r.g; if (!v || !Number.isInteger(v.n) || !Number.isInteger(v.f) || v.n < (g.bid ? 1 : least(g)) || v.n > pool(g).length || v.f < 1 || v.f > 6 || !higher(g.bid, v.n, v.f)) return;
    g.bid = { n: v.n, f: v.f, by: id }; g.cur = afterDice(r, id); diceTurn(r);
  }
  function liar(r, id) { const g = r.g; if (!g.bid) return; const c = pool(g).filter(x => x === g.bid.f).length; g.open = { c, by: id, lose: c >= g.bid.n ? id : g.bid.by }; phase(r, 'open', 16); slip(r, [[g.open.lose, 'เสียเต๋า']]); }
  const canCall = (r, id) => r.ph === 'dice' && !!r.g.bid && r.g.bid.by !== id && stay(r).includes(id); // ใครก็จับโกหกได้ ไม่ต้องรอตา

  /* คำต้องห้าม: ทุกคนเห็นคำของเพื่อน แต่ไม่เห็นของตัวเอง (ดู view) */
  function fresh(r, id) { const g = r.g; let w, i = 0; do w = draw(r, 'taboo', TABOO); while (Object.values(g.tw).includes(w) && ++i < 200); g.tw[id] = w; }
  function caught(r, by, id, k) {
    const g = r.g; if (r.ph !== 'chat' || by === id || !stay(r).includes(id) || !stay(r).includes(by) || g.k[id] !== k) return; // k กันสองคนกดจับคำเดียวกันซ้ำ
    const had = Object.fromEntries(r.P.map(p => [p.id, [p.shield, p.last]])), x = g.hell ? 2 : 1;
    g.undo = { sips: { ...g.sips }, had, tick: [...g.tick], rest: r.end - Date.now(), dur: r.dur };
    g.log.push({ id, by, w: g.tw[id], x, n: ++g.k[id] }); g.hits[id] = (g.hits[id] || 0) + x; fresh(r, id);
    if (g.hits[id] >= HEARTS) { g.ko = id; phase(r, 'ko', 9); } // ยังกดยกเลิกได้ระหว่างนี้
    else g.tick = g.tick.filter(t => Date.now() - t.at < 15000);
    slip(r, [[id, 'พูดคำต้องห้าม']]); bump(r);
  }
  function uncaught(r, by) {
    const g = r.g, x = g.log[g.log.length - 1], u = g.undo; if (!x || !u || (x.by !== by && by !== r.host)) return;
    g.log.pop(); g.hits[x.id] -= x.x; g.undo = null;
    if (r.ph === 'ko') { g.ko = null; phase(r, 'chat', Math.max(5, u.rest / 1000)); r.dur = u.dur; }
    g.sips = u.sips; g.tick = u.tick; r.P.forEach(p => { if (u.had[p.id]) [p.shield, p.last] = u.had[p.id]; }); bump(r);
  }
  const mouths = r => rank(r, Object.fromEntries(stay(r).map(i => [i, -Math.min(HEARTS, r.g.hits[i] || 0)])));

  /* วงเหล้า: ครั้งละ 1 ช็อตต่อคน รวมทุกเหตุที่เกิดพร้อมกัน  tick = ใบสรุปของรอบนั้น
     kind: drink ต้องดื่ม, done ดื่มแล้ว, skip ขอผ่าน, card ใช้การ์ด, rest เพิ่งดื่มไปหรือครบโควตา */
  const resting = (r, id) => (r.g.sips[id] || 0) >= SIPCAP || Date.now() - P(r, id).last < REST;
  function deal(r, id, why, event) {
    const g = r.g, p = P(r, id); if (!p || p.gone || !g.ids.includes(id)) return null;
    const t = { id, event, why, at: Date.now(), kind: 'drink', last: p.last };
    g.tick = g.tick.filter(x => x.id !== id); g.tick.push(t);
    if (resting(r, id)) { t.kind = 'rest'; return t; }
    g.sips[id] = (g.sips[id] || 0) + 1; r.drunk[id] = (r.drunk[id] || 0) + 1; p.last = t.at; return t;
  }
  function charge(r, list) {
    const g = r.g; if (!g || !list.length) return;
    const why = new Map(); for (const [id, w] of list) why.set(id, [...new Set([...(why.get(id) || []), w])]);
    const event = ++g.event, hit = new Set(); for (const [id, w] of why) { const t = deal(r, id, w, event); if (t && t.kind === 'drink') hit.add(id); }
    buddy(r, hit, why, event); bump(r);
  }
  function buddy(r, hit, why, event) { const g = r.g; if (g.rule?.k !== 'buddy') return; const [a, b] = g.rule.ids; for (const [x, y] of [[a, b], [b, a]]) if (hit.has(x) && !why.has(y)) deal(r, y, ['บัดดี้นรกของ ' + P(r, x).n], event); }
  const slip = (r, list) => { if (r.mode === 'devil') charge(r, list); }; // พลาดระหว่างเกม
  function lot(r, pool) { // เด็กน้อย: สุ่มคนแพ้ 1 คน ใครดื่มน้อยสุดในห้องโดนก่อน
    const a = pool.filter(i => P(r, i) && !P(r, i).gone && !resting(r, i) && !r.g.tick.some(t => t.id === i)); if (!a.length) return null;
    const low = Math.min(...a.map(i => r.drunk[i] || 0)); return shuf(a.filter(i => (r.drunk[i] || 0) === low))[0];
  }
  function ticketAction(r, id, a) {
    const g = r.g; if (!g || r.mode === 'fun' || a.n !== r.turnNo) return;
    const t = g.tick.find(x => x.id === id && x.event === a.v), p = P(r, id); if (!t || t.kind !== 'drink') return;
    if (a.t === 'drank') { t.kind = 'done'; return bump(r); }
    const back = () => { g.sips[id]--; r.drunk[id]--; p.last = t.last; };
    if (a.t === 'pass') { t.kind = 'skip'; back(); return bump(r); }
    if (!p.shield || g.rule?.k === 'nocard') return;
    const to = mirrors(r, id);
    if (to && (!a.to || !to.includes(a.to))) return;
    p.shield = 0; t.kind = 'card'; back();
    if (to) { t.to = a.to; const n = deal(r, a.to, [p.n + ' สะท้อนใส่'], ++g.event); if (n.kind === 'drink') buddy(r, new Set([a.to]), new Map(g.tick.map(x => [x.id, 1])), g.event); }
    else if (g.lot) { const x = lot(r, g.lot); if (x) { deal(r, x, ['สุ่มใหม่แทน ' + p.n], ++g.event); } }
    bump(r);
  }
  // การ์ดสะท้อน: เลือกได้เฉพาะคนที่ยังไม่โดนรอบนี้ ถ้าไม่มีใครเหลือ การ์ดกลับไปกันเฉย ๆ
  function mirrors(r, id) { const g = r.g; if (g.rule?.k !== 'mirror') return null; const a = stay(r).filter(i => i !== id && !g.tick.some(t => t.id === i) && !resting(r, i)); return a.length ? a : null; }

  /* ไพ่ใบเดียว: ทุกคนเห็นไพ่คนอื่น แต่ไม่เห็นของตัวเอง (ดู view) */
  function hand(r) { const g = r.g, d = shuf(Array.from({ length: 24 }, (_, i) => i % 12 + 1)); g.hand = {}; g.pick = {}; g.gain = null; stay(r).forEach(i => g.hand[i] = d.pop()); phase(r, 'hand', 90); }
  function reveal(r) {
    const g = r.g, a = stay(r), F = a.filter(i => g.pick[i] === 'fight'), top = Math.max(0, ...F.map(i => g.hand[i])), W = F.filter(i => g.hand[i] === top); let pot = 0; g.gain = {};
    a.forEach(i => { const x = !F.length || W.includes(i) ? 0 : Math.min(g.chips[i], F.includes(i) ? 3 : 1); g.gain[i] = -x; pot += x; });
    W.forEach(i => g.gain[i] = Math.floor(pot / W.length)); a.forEach(i => g.chips[i] += g.gain[i]); phase(r, 'show', 12);
    const list = []; a.forEach(i => { if (F.includes(i)) { g.folds[i] = 0; if (!W.includes(i)) list.push([i, 'สู้แล้วแพ้']); } else if ((g.folds[i] = (g.folds[i] || 0) + 1) === 2) { g.folds[i] = 0; list.push([i, 'หมอบ 2 ตาติด']); } }); slip(r, list);
  }

  /* มีคนออกกลางเกมเล็ก */
  function left(r, id) {
    const g = r.g; if (stay(r).length < 2) { r.ph = 'lobby'; r.g = null; r.end = 0; return bump(r); }
    if (r.game === 'bomb') return ['arm', 'bomb'].includes(r.ph) && alive(r).length < 2 ? defused(r) : r.ph === 'bomb' && g.hold === id ? pass(r) : undefined;
    if (r.game === 'dice') { if (r.ph === 'dice') { delete g.cup[id]; if (g.bid && (g.bid.by === id || g.bid.n > pool(g).length)) g.bid = null; diceTurn(r); } return; }
    if (r.game === 'taboo') return r.ph === 'ko' && g.ko === id ? mouths(r) : undefined;
    check(r);
  }
  const SMALL = ['bomb', 'dice', 'taboo', 'poker'];

  /* ใครบ้างที่ต้องกดในช่วงนี้ */
  function need(r) {
    const g = r.g; if (!g) return [];
    const a = { reveal: () => g.ids, turn: () => [g.ids[g.i % g.ids.length]], talk: () => live(r), vote: () => live(r), night: () => live(r), ask: () => [g.ans], guess: () => g.ids.filter(i => g.role[i] === 'spy'), king: () => [g.king], bomb: () => [g.hold], dice: () => [g.cur], hand: () => g.ids }[r.ph];
    return a ? a().filter(id => !P(r, id) ? false : !P(r, id).gone) : [];
  }
  function check(r) { if (['arm', 'bomb', 'boom', 'dayend', 'dice', 'open', 'chat', 'ko', 'show'].includes(r.ph)) return; // ช่วงพวกนี้เดินตามเวลา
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
      case 'chat': case 'ko': return mouths(r);
      case 'arm': return light(r);
      case 'bomb': g.hits[g.hold] = (g.hits[g.hold] || 0) + 1; g.hp[g.hold]--; g.n++; phase(r, 'boom', r.mode === 'devil' ? 12 : 8); return slip(r, [[g.hold, 'โดนระเบิด']]);
      case 'boom': return g.n >= bombs(r) || alive(r).length < 2 ? defused(r) : arm(r);
      case 'dice': return g.bid ? liar(r, g.cur) : bid(r, g.cur, { n: least(g), f: g.cup[g.cur][0] });
      case 'open': { const x = g.open.lose; if (stay(r).includes(x)) { if (--g.dice[x] < 1) return rank(r, g.dice); g.cur = x; } return shake(r); }
      case 'hand': return reveal(r);
      case 'show': return ++g.rn >= HANDS ? rank(r, g.chips) : hand(r);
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
    if (!over(r)) { phase(r, 'dayend', 10); slip(r, g.due); g.due = []; }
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
  function finish(r,ids,side,lose) {
    const g=r.g;
    if(g.win)return;
    g.win=ids;g.side=side;r.finished=true;
    g.lose=lose||(ids.length||side==='none'&&!SMALL.includes(r.game)?g.ids.filter(i=>!ids.includes(i)):[]);
    g.hunted=!!g.boss&&ids.length>0&&g.lose.includes(g.boss);
    if(ids.length){
      r.completed++;
      for(const id of g.ids){
        const p=P(r,id); if(!p||p.gone)continue;
        const won=ids.includes(id);
        const bonus=g.sharp.has(id)?'โหวตถูก':
          won&&g.role[id]==='spy'&&g.said===g.place?'ทายสถานที่ถูก':
          won&&hidden(g.role[id])&&!g.suspected.has(id)?'ไม่มีใครโหวตจับ':'';
        const hunt=g.hunted&&won, gain=((won?3:SMALL.includes(r.game)&&!g.lose.includes(id)?1:0)+(bonus?1:0)+(hunt?1:0))*(g.final?2:1);
        p.played++;
        p.wins+=Number(won);
        p.score+=gain;
        p.byGame[r.game]+=gain;
        g.awards[id]={gain,bonus,hunt};
      }
    }
    phase(r,'result');
    const L=g.lose.filter(i=>P(r,i)&&!P(r,i).gone);
    if(r.mode==='kid'&&L.length){const x=lot(r,g.lot=L);if(x)charge(r,[[x,L.length>1?'ถูกสุ่มจากคนแพ้ '+L.length+' คน':'แพ้เกมนี้']]);}
    if(r.mode==='tipsy')charge(r,L.map(id=>[id,side==='none'?'ไม่มีใครทายคำได้':SMALL.includes(r.game)?'แพ้เกมนี้':'ฝั่งแพ้']));
    if(r.mode==='devil'&&(!SMALL.includes(r.game)||r.game==='poker')){
      const list=[...(g.due||[]),...L.map(id=>[id,side==='none'?'ไม่มีใครทายคำได้':SMALL.includes(r.game)?'ชิปน้อยสุด':'ฝั่งแพ้'])];
      if(['duck','spy','word'].includes(r.game))for(const [v,t] of Object.entries(g.votes))if(!hidden(g.role[v])&&!hidden(g.role[t]))list.push([v,'โหวตผิดตัว']);
      charge(r,list);
    }
    // การ์ดป้องกัน: ชนะครบ 2 เกมได้ 1 ใบ ถือได้ใบเดียว นับหลังคิดโทษของตานี้
    for(const id of ids){const p=P(r,id);if(p&&!p.gone&&!p.shield&&++p.streak>=2){p.shield=1;p.streak=0;g.lucky.push(id);}}
    // ตัวช่วยที่โหล่ ทุก 3 เกม ถ้าแต้มเท่ากันสุ่ม 1 คน
    if(ids.length&&r.completed%3===0&&!nightOver(r)&&g.ids.length>2){
      const a=g.ids.map(i=>P(r,i)).filter(p=>p&&!p.gone),low=Math.min(...a.map(p=>p.score)),z=a.filter(p=>p.score===low&&!p.shield);
      if(z.length&&a.some(p=>p.score>low)){const p=z[rnd(z.length)];p.shield=1;p.streak=0;g.gift=p.id;}
    }
  }

  /* จบคืน: podium ประกาศอันดับ -> pal ที่โหล่เลือกเพื่อน -> order ราชาประจำคืนสั่ง -> end
     แต้มเท่ากันดูจำนวนเกมที่ชนะ แล้วค่อยสุ่ม  ที่ 2-3 ได้รับยกเว้น (ไม่ถึง 5 คน ยกเว้นแค่ที่ 2) */
  const finStep = (r, step) => { r.fin.step = step; phase(r, 'final'); };
  const there = (r, a) => a.filter(i => P(r, i) && !P(r, i).gone);
  function finale(r) {
    const a = shuf(r.P.filter(p => !p.gone && (p.played || p.score))).sort((x, y) => y.score - x.score || y.wins - x.wins); if (a.length < 2) throw new Error('ต้องมีคนเล่นจบอย่างน้อย 1 เกมก่อน');
    const ids = a.map(p => p.id), last = ids[ids.length - 1];
    r.g = null; r.rule = null; r.fin = { ids, king: ids[0], last, free: ids.slice(1, ids.length > 4 ? 3 : 2).filter(i => i !== last), pal: null, order: null, safe: [] }; finStep(r, 'podium');
  }
  const pals = r => { const f = r.fin; return there(r, f.ids).filter(i => i !== f.last && (i !== f.king || f.ids.length === 4) && !f.free.includes(i)); }; // 4 คนลากที่ 1 ได้ ไม่งั้นไม่มีให้เลือก
  const subjects = r => { const f = r.fin; return r.mode === 'fun' ? there(r, [f.last, f.pal].filter(i => i && i !== f.king)) : there(r, f.ids).filter(i => i !== f.king && !f.free.includes(i)); };
  const finFits = (o, mode, n) => !o.next && fits(o, mode, n) && (mode === 'fun' ? o.pick === Math.min(n, 2) : o.pick || n > 2); // ไม่ดื่ม: ต้องได้ทำครบทั้งคู่ / วงเหล้า: คำสั่งทั้งวงต้องมีอย่างน้อย 3 คน
  function finNext(r) { const f = r.fin; if (f.step === 'podium') return finStep(r, pals(r).length ? 'pal' : 'order'); if (f.step === 'pal') return finStep(r, 'order'); if (f.step === 'order') return finStep(r, 'end'); }
  function finAct(r, id, a) {
    const f = r.fin, host = id === r.host; if (r.ph !== 'final' || a.n !== r.turnNo) return;
    if (a.t === 'finNext') { if (host) finNext(r); return; }
    if (a.t === 'pal') { if (f.step === 'pal' && id === f.last && pals(r).includes(a.v)) { f.pal = a.v; finStep(r, 'order'); } return; }
    if (a.t === 'order' && f.step === 'order' && id === f.king) {
      const v = a.v || {}, men = subjects(r), o = Number.isInteger(v.i) && ORDERS[v.i], ids = Array.isArray(v.ids) ? v.ids : [];
      if (v.i === 'own') f.order = { t: 'ราชาประจำคืนสั่งเอง ฟังให้ดี!', ids: [] };
      else if (!o || !finFits(o, r.mode, men.length) || ids.length !== (o.pick || 0) || new Set(ids).size !== ids.length || !ids.every(i => men.includes(i))) return;
      else f.order = { t: orderText(r, o, ids), ids };
      return finStep(r, 'end');
    }
    if (a.t === 'night' && host) { // คืนใหม่ เริ่มนับแต้มใหม่ทั้งห้อง
      r.P.forEach(wipe); r.completed = 0; r.finished = false; r.drunk = {}; r.kings = {}; r.lastKing = null; r.fin = null; phase(r, 'lobby');
    }
  }
  const finHit = r => { const f = r.fin; return [...new Set([...(r.mode === 'fun' ? [] : [f.last, f.pal].filter(Boolean)), ...(f.order ? f.order.ids.length ? f.order.ids : subjects(r) : [])])]; };
  const wipe = p => { p.score = p.head = p.wins = p.played = p.shield = p.streak = 0; for (const k in p.byGame) p.byGame[k] = 0; };

  /* พระราชา: สุ่มจากคนที่ชนะตานี้ ใครเป็นมาน้อยสุดได้ก่อน จะได้ไม่ซ้ำคนเดิม */
  const heirs = r => r.g && !r.g.king ? r.g.win.filter(i => P(r, i) && !P(r, i).gone) : [];
  function crown(r) {
    const h = heirs(r); if (!h.length) return;
    const c = h.length > 1 ? h.filter(i => i !== r.lastKing) : h; // ไม่ให้คนเดิมสองตาติด
    const low = Math.min(...c.map(i => r.kings[i] || 0)), k = shuf(c.filter(i => (r.kings[i] || 0) === low))[0];
    r.kings[k] = (r.kings[k] || 0) + 1; r.g.pool = h; r.g.king = r.lastKing = k; phase(r, 'king');
  }

  const orderText = (r, o, ids) => o.t.replace('{A}', () => P(r, ids[0]).n).replace('{B}', () => P(r, ids[1]).n).replace('{โดน}', r.mode === 'fun' ? 'โดนทั้งวงสั่งเต้น 5 วินาที' : 'ดื่ม 1 ช็อต');
  function order(r, v) {
    const g = r.g; if (g.order || !v) return;
    if (v.i === 'own') { g.order = { t: 'พระราชาสั่งเอง ฟังให้ดี!', ids: [] }; return bump(r); }
    const o = Number.isInteger(v.i) && ORDERS[v.i], ids = Array.isArray(v.ids) ? v.ids : [], a = stay(r).filter(i => i !== g.king);
    if (!o || !fits(o, r.mode, a.length) || ids.length !== (o.pick || 0) || new Set(ids).size !== ids.length || !ids.every(i => a.includes(i))) return;
    g.order = { t: orderText(r, o, ids), ids, next: !!o.next };
    if (o.next) r.rule = { k: o.k || null, bar: !!o.bar, t: g.order.t, ids };
    bump(r);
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
      case 'dry': if (typeof a.v === 'boolean') { p.dry = a.v; bump(r); } return; // แก้วไม่มีแอลกอฮอล์ รู้เฉพาะเจ้าตัว
      case 'mode': if (host && r.ph === 'lobby' && typeof a.v === 'string' && Object.hasOwn(MODES, a.v)) { if ((r.mode === 'fun') !== (a.v === 'fun')) r.rule = null; r.mode = a.v; bump(r); } return;
      case 'drank': case 'pass': case 'card': return ticketAction(r, id, a);
      case 'shield': // การ์ดป้องกัน ใช้ปฏิเสธคำสั่งพระราชา
        if (r.ph === 'final') { const f = r.fin; if (f.step === 'end' && p.shield && !f.safe.includes(id) && finHit(r).includes(id)) { p.shield = 0; f.safe.push(id); bump(r); } return; }
        if (g && r.ph === 'king' && g.order && p.shield && id !== g.king && isIn(r, id) && (!g.order.ids.length || g.order.ids.includes(id))) { p.shield = 0; g.safe.push(id); if (r.rule && r.rule.ids.includes(id)) r.rule = null; bump(r); } return;
      case 'liar': if (g && canCall(r, id) && a.n === r.turnNo) liar(r, id); return;
      case 'catch': if (g && r.ph === 'chat' && a.v) caught(r, id, a.v.id, a.v.k); return;
      case 'uncatch': if (g && (r.ph === 'chat' || r.ph === 'ko')) uncaught(r, id); return;
      case 'goal': if (host && r.ph === 'lobby' && GOALS.includes(a.v) && (!a.v || a.v > r.completed)) { r.goal = a.v; bump(r); } return;
      case 'finale': if (host && (r.ph === 'lobby' || r.ph === 'result') && a.n === r.turnNo && r.completed > 0) finale(r); return;
      case 'finNext': case 'pal': case 'night': return finAct(r, id, a);
      case 'order': if (r.ph === 'final') return finAct(r, id, a); break;
      case 'king': if (host && r.ph === 'result' && a.n===r.turnNo) crown(r); return;
      case 'level': if(host && r.ph==='lobby' && r.game==='word' && Object.hasOwn(LEVELS,a.v) && typeof a.v==='string'){r.level=a.v;bump(r);} return;
      case 'time': if (host && r.ph==='lobby' && (r.game==='word' || r.game==='taboo') && TIMES.includes(a.v)) { r.askMin = a.v; bump(r); } return; // มีผลตาถัดไป
      case 'lobby': if (host&&a.n===r.turnNo) { r.g=null;r.fin=null;phase(r,'lobby'); } return;
      case 'kick': if (host && a.v !== id && r.ph === 'lobby') { r.P = r.P.filter(x => x.id !== a.v); bump(r); } return;
      case 'force': if (host && g && r.ph !== 'result' && a.n === r.turnNo) r.ph === 'bomb' ? pass(r) : next(r); return;
      case 'leave': p.gone = true; p.on = false; if (!g || r.ph === 'lobby' || r.ph === 'result' || !isIn(r, id)) r.P = r.P.filter(x => x !== p); bump(r); passHost(r); if (g && r.ph !== 'result' && r.ph !== 'lobby') { if (!r.P.some(x => x.in && !x.gone)) { r.ph = 'lobby'; r.g = null; } else if (SMALL.includes(r.game) && r.ph !== 'king') left(r, id); else check(r); } return;
    }
    if (!must || a.n !== r.turnNo) return; // กันกดซ้ำหรือกดค้างจากหน้าก่อน
    if (r.ph === 'king') { if (a.t === 'order') return order(r, a.v); if (a.t === 'ok' && g.order) return done(); return; }
    if (a.t === 'ok' && ['reveal', 'turn', 'talk'].includes(r.ph)) return done();
    if (r.ph === 'dice') { if (a.t === 'bid') bid(r, id, a.v); return; }
    if (r.ph === 'hand') { if (a.t === 'fight' || a.t === 'fold') { g.pick[id] = a.t; done(); } return; }
    if (a.t === 'vote' && r.ph === 'vote' && g.cand.includes(a.v) && a.v !== id) { g.votes[id] = a.v; return done(); }
    if (r.ph === 'bomb' && a.t === 'back' && canBack(r)) { const to = g.prev; g.back[id] = 1; g.flip = (g.flip || 0) + 1; return pass(r, to); }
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
    const g = r.g;
    if (r.end && now >= r.end) { r.end = 0; return next(r); }
    if (r.ph === 'bomb' && !g.hot && now >= g.hotAt) { g.hot = true; bump(r); } // พ้นช่วงปลอดภัยแล้ว บึ้มได้ทุกเมื่อ
    if (r.ph === 'chat' && !g.hell && r.end - now <= HELL * 1000) { g.hell = true; bump(r); }
  }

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
      P: r.P.filter(p => !p.gone).map(p => ({ id: p.id, n: p.n, c: p.c, s: p.score, wins:p.wins, played:p.played, by:{...p.byGame}, head:p.head,
        ...(r.ph==='result'&&g&&g.awards[p.id]?g.awards[p.id]:{}), on: p.on, sh: !!p.shield, h: p.id === r.host, dead: !!g && g.dead.includes(p.id) })), todo: null };
    o.completed=r.completed; o.level=r.level;
    o.finished=r.finished; o.goal=r.goal; o.goals=GOALS; o.night=nightOver(r); o.final=g?g.final:lastGame(r);
    const boss=g?g.boss:leader(r); if(boss&&P(r,boss))o.boss=pub(boss);
    o.askMin = r.askMin; o.times = TIMES;
    o.mode = r.mode; o.me.dry = me.dry; o.me.shield = !!me.shield; o.me.near = me.streak > 0; o.cap = SIPCAP;
    const rule = r.ph === 'lobby' || r.ph === 'king' || !g ? r.rule : g.rule; if (rule) o.rule = { k: rule.k, t: rule.t, mine: rule.ids.includes(id) };
    if (r.ph === 'result' && r.rule) o.nextRule = r.rule.t;
    if (r.ph === 'final') {
      const f = r.fin, at = i => P(r, i) ? { ...pub(i), s: P(r, i).score, wins: P(r, i).wins } : null;
      o.fin = { step: f.step, top: f.ids.slice(0, 3).map(at).filter(Boolean), last: at(f.last), king: pub(f.king), free: f.free.filter(i => P(r, i)).map(pub), pal: f.pal && P(r, f.pal) ? pub(f.pal) : null, order: f.order ? { t: f.order.t } : null, safe: f.safe.filter(i => P(r, i)).map(pub), rank: f.ids.indexOf(id) + 1, n: f.ids.length, hit: f.step === 'end' && finHit(r).includes(id) && !f.safe.includes(id) };
      if (f.step === 'pal' && id === f.last) { o.todo = 'pal'; o.cand = pals(r).map(pub); }
      if (f.step === 'order' && id === f.king) { o.todo = 'finorder'; o.men = subjects(r).map(pub); }
    }
    if (!g) return o;
    if (g.tick.length) o.tick = g.tick.filter(t => P(r, t.id) && !P(r, t.id).gone).map(t => t.id === id
      ? { ...pub(id), kind: t.kind, why: t.why, event: t.event, to: t.to ? pub(t.to).n : undefined, mirror: t.kind === 'drink' && me.shield ? (mirrors(r, id) || []).map(pub) : undefined, nocard: g.rule?.k === 'nocard' }
      : { ...pub(t.id), kind: t.kind === 'skip' ? 'done' : t.kind, why: t.why, to: t.to ? pub(t.to).n : undefined }); // ใครขอผ่าน เพื่อนไม่เห็น
    if (r.ph === 'result' && r.mode !== 'fun') { o.drinks = stay(r).filter(i => g.sips[i]).map(i => ({ ...pub(i), x: g.sips[i] })).sort((a, b) => b.x - a.x); if (r.mode === 'kid') o.lot = g.lot ? g.lot.filter(i => P(r, i)).map(pub) : []; }
    if (g.safe.length) o.safe = g.safe.map(pub);
    if (g.lucky.length && r.ph === 'result') o.lucky = g.lucky.filter(i => P(r, i)).map(pub);
    if (g.king) o.king = pub(g.king);
    if (r.ph === 'king') { o.pool = g.pool.map(pub); if (g.order) o.order = { t: g.order.t, ids: g.order.ids, next: g.order.next, mine: g.order.ids.includes(id) }; else if (id === g.king) o.men = stay(r).filter(i => i !== id).map(pub); }
    if (r.ph === 'result'){o.heirs=heirs(r).length;o.lose=g.lose.filter(i=>P(r,i)).map(pub);o.winners=g.win.filter(i=>P(r,i)).map(pub);o.small=SMALL.includes(r.game);o.hunted=g.hunted;if(g.gift&&P(r,g.gift))o.gift=pub(g.gift);}
    o.nd = nd.length; o.dn = nd.filter(i => r.done[i]).length;
    if (r.ph !== 'night') o.wait = nd.filter(i => !r.done[i]).map(pub);
    if (r.game === 'bomb') o.me.out = inn && !(g.hp[id] > 0);
    if (inn && r.ph !== 'result' && r.ph !== 'king') o.mine = secret(r, id);
    const must = nd.includes(id) && !r.done[id];
    if (r.ph === 'turn') {
      const a = g.ids, L = a.length, i = g.i % L, rd = Math.floor(g.i / L) + 1, here = x => P(r, x) && !P(r, x).gone;
      let x = g.i + 1; while (x < L * g.rounds && !here(a[x % L])) x++;
      o.cur = pub(a[i]); o.nx = x < L * g.rounds ? pub(a[x % L]) : null; o.rd = [rd, g.rounds]; o.pos = [i + 1, L];
      if (r.game === 'spy') { let t = i + rd; while (t < i + 2 * L && (t % L === i || !here(a[t % L]))) t++; o.to = pub(a[t % L]); } // รอบ 2 ได้ถามคนใหม่
    }
    if (r.game === 'dice') {
      o.dice = g.ids.filter(i => stay(r).includes(i)).map(i => ({ ...pub(i), k: g.dice[i], ...(r.ph === 'open' ? { cup: g.cup[i] } : {}) })); o.sum = pool(g).length; o.call = canCall(r, id); o.least = least(g);
      if (r.ph !== 'result') o.cup = g.cup[id] || []; o.cur = pub(g.cur); o.bid = g.bid ? { n: g.bid.n, f: g.bid.f, by: pub(g.bid.by) } : null;
      if (r.ph === 'open') o.open = { c: g.open.c, by: pub(g.open.by), lose: pub(g.open.lose) };
    }
    if (r.game === 'taboo') {
      const end = r.ph === 'result' || r.ph === 'king';
      o.tb = { w: stay(r).map(i => ({ ...pub(i), w: i === id && !end ? null : g.tw[i], k: g.k[i], hits: g.hits[i] || 0, hp: Math.max(0, HEARTS - (g.hits[i] || 0)) })), log: g.log.slice(-1).map(x => ({ who: pub(x.id), by: pub(x.by), w: x.w, x: x.x, n: g.log.length })), undo: !!g.undo, hearts: HEARTS, hell: g.hell, ko: g.ko ? pub(g.ko) : null };
      o.chats = g.chats; o.dur = r.dur;
    }
    if (r.game === 'poker') {
      const open = r.ph === 'show' || r.ph === 'result' || r.ph === 'king';
      o.pk = stay(r).map(i => ({ ...pub(i), chips: g.chips[i], card: open || i !== id ? g.hand[i] : null, done: !!g.pick[i], ...(open ? { pick: g.pick[i] || 'fold', gain: g.gain[i] } : {}) })); o.rn = g.rn + 1; o.hands = HANDS;
    }
    if (r.game === 'bomb') { o.topic = g.topic; o.hold = pub(g.hold); o.nx = pub(after(r)); o.bn = g.n; o.bt = bombs(r); o.hot = !!g.hot; o.flip = g.flip || 0; o.hp = stay(r).map(i => ({ ...pub(i), hp: g.hp[i], max: g.ids.length === 2 ? 2 : 1 })); if (r.ph === 'bomb' && id === g.hold && canBack(r)) o.back = pub(g.prev); if (r.ph === 'result') o.hits = g.ids.filter(i => g.hits[i]).map(i => ({ ...pub(i), x: g.hits[i] })); }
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
    const t = v.tick && v.tick.find(x => x.id === v.me.id && x.kind === 'drink');
    if (t) return v.me.shield && !t.nocard ? { t: 'card', v: t.event, to: t.mirror.length ? any(t.mirror).id : undefined, n } : { t: 'drank', v: t.event, n };
    if (v.todo === 'pal') return { t: 'pal', v: any(v.cand).id, n };
    if (v.todo === 'finorder' || (v.ph === 'king' && v.todo && !v.order)) { const ok = v.todo === 'finorder' ? finFits : fits, a = ORDERS.map((o, i) => i).filter(i => ok(ORDERS[i], v.mode, v.men.length)), i = any(a); if (i == null) return { t: 'order', v: { i: 'own' }, n }; return { t: 'order', v: { i, ids: shuf([...v.men]).slice(0, ORDERS[i].pick || 0).map(x => x.id) }, n }; }
    if (v.call && !v.todo) { const own = v.cup.filter(x => x === v.bid.f).length; return v.bid.n > own + (v.sum - v.cup.length) / 6 + 2 ? { t: 'liar', n } : null; }
    if (v.ph === 'chat') { const x = any(v.tb.w.filter(p => p.w)); return x && !rnd(700) ? { t: 'catch', v: { id: x.id, k: x.k }, n } : null; }
    switch (v.todo) {
      case 'reveal': case 'turn': case 'talk': case 'king': case 'bomb': case 'night-vil': case 'night-saw': return { t: 'ok', n };
      case 'vote': return { t: 'vote', v: any(v.cand).id, n };
      case 'ask': return { t: 'solved', n };
      case 'guess': return { t: 'guess', v: any(v.list), n };
      case 'hand': { const m = Math.max(...v.pk.filter(p => p.card).map(p => p.card)); return { t: Math.random() * 12 > m - 2 ? 'fight' : 'fold', n }; }
      case 'dice': { const b = v.bid; if (!b) return { t: 'bid', v: { n: v.least, f: any(v.cup) }, n }; const own = v.cup.filter(x => x === b.f).length, est = own + (v.sum - v.cup.length) / 6; if (b.n > est + .9 || (b.n >= v.sum && b.f === 6)) return { t: 'liar', n }; const f = v.cup.find(x => x > b.f); return { t: 'bid', v: f ? { n: b.n, f } : b.n < v.sum ? { n: b.n + 1, f: any(v.cup) } : { n: b.n, f: 6 }, n }; }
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
  const SAY = {'จริง': 'เรื่องจริงนะ ไม่ได้แต่งเลย','เออ': 'เออ ว่าแต่เมื่อกี้ถึงไหนแล้ว','กิน': 'เดี๋ยวจบเกมไปกินอะไรกันต่อไหม','หิว': 'เริ่มหิวแล้วนะเนี่ย','ร้อน': 'ทำไมห้องมันร้อนแบบนี้','ง่วง': 'นี่เพิ่งสามทุ่มเอง ง่วงซะแล้ว','เพื่อน': 'มีเพื่อนแบบนี้ไม่ต้องมีศัตรูแล้ว','สวย': 'วิวตรงนั้นสวยจนต้องจอดรถดู','รัก': 'รักใครไม่เท่ารักตัวเองหรอก','เงิน': 'สิ้นเดือนทีไรเงินหายไปไหนหมด','งาน': 'พรุ่งนี้มีงานเช้าด้วยสิ','นอน': 'เมื่อคืนนอนไปแค่สามชั่วโมง','มือถือ': 'มือถือจะหมดแบตแล้ว ใครมีสายชาร์จ','แม่': 'แม่โทรตามตั้งแต่สองทุ่ม','แฟน': 'แฟนให้กลับก่อนเที่ยงคืน','บ้าน': 'ขับกลับบ้านอีกตั้งไกล','รถ': 'รถติดเป็นชั่วโมงกว่าจะถึง','เมื่อวาน': 'เมื่อวานก็พูดแบบนี้','พรุ่งนี้': 'พรุ่งนี้ค่อยว่ากันใหม่','วันนี้': 'วันนี้ดวงดีแปลก ๆ','ตอนนี้': 'ตอนนี้ใครแต้มนำอยู่','ทำไม': 'ทำไมทุกคนมองหน้าเราแบบนั้น','อะไร': 'เมื่อกี้พูดอะไรผิดไปหรือเปล่า','ใคร': 'ใครเป็นคนเลือกเกมนี้เนี่ย','ที่ไหน': 'เสื้อตัวนี้ซื้อที่ไหนมา','เท่าไหร่': 'มื้อนี้หารกันคนละเท่าไหร่','เก่ง': 'เล่นเก่งแบบนี้แอบซ้อมมาแน่','ตลก': 'เมื่อกี้หน้าเธอตลกมาก','โกหก': 'เราโกหกไม่เป็นเลยสักนิด','เล่น': 'เล่นอีกตาแล้วค่อยกลับ','ฟัง': 'ตั้งใจฟังหน่อย เรื่องนี้สำคัญ','เพลง': 'เพลงนี้ขึ้นทีไรต้องร้องตาม','หนัง': 'หนังเรื่องนั้นหักมุมมาก','ฝน': 'ข้างนอกฝนตกแล้วนะ','น้ำ': 'ขอน้ำเปล่าแก้วนึง','ข้าว': 'ตั้งแต่เที่ยงยังไม่ได้แตะข้าวเลย','ไก่': 'ไก่ทอดร้านหน้าปากซอยเด็ดสุด','หมู': 'สั่งหมูสามชั้นเพิ่มอีกถาดสิ','อร่อย': 'ร้านนั้นอร่อยสมคำเล่าลือ','เผ็ด': 'เผ็ดจนน้ำตาไหล','แพง': 'แพงขนาดนั้นใครจะไปซื้อไหว','ถูก': 'ทายถูกได้ยังไงเนี่ย','ซื้อ': 'ซื้อมาแล้วก็ยังไม่เคยใช้','เหนื่อย': 'แค่เดินขึ้นบันไดก็เหนื่อยแล้ว','สนุก': 'วงนี้สนุกกว่าที่คิด','เบื่อ': 'ดูเรื่องเดิมซ้ำจนเบื่อ','โอเค': 'โอเค งั้นเอาตามนั้น','ขอโทษ': 'ขอโทษที เมื่อกี้มองทางอื่นอยู่','ขอบคุณ': 'ขอบคุณที่เลี้ยงนะ','สวัสดี': 'สวัสดีครับท่านผู้ชม','เฮ้ย': 'เฮ้ย เดี๋ยวก่อนสิ','โห': 'โห กล้าพูดเนอะ','เดี๋ยว': 'เดี๋ยวขอคิดแป๊บนึง','แป๊บ': 'แป๊บนึง ขอเข้าห้องน้ำ','ก่อน': 'ขอตัวกลับก่อนได้ไหม','อีก': 'เอาอีกสักรอบไหม','นิดนึง': 'ขยับไปทางนั้นนิดนึง','เกม': 'เกมนี้เดาใจกันยากนะ','ชนะ': 'ตานี้เราชนะแน่นอน','แพ้': 'แพ้มาสามตาติดแล้ว','บอก': 'ก็บอกแล้วว่าอย่าเชื่อ'};
  const TALK = ['เมื่อกี้คุยเรื่องอะไรกันอยู่นะ','จบเกมแล้วไปไหนต่อดี','คิดว่าตานี้ใครจะรอด','เล่าเรื่องวันนี้ให้ฟังหน่อย','ทำไมเงียบจัง มีพิรุธนะ'];
  function dialogue(r,v){
    const g=r.g;
    if(!g)return;
    if(v.ph==='bomb'){if(v.todo)v.say=g.say;else v.line=v.hold.n+' พูดว่า “'+g.word+'”'}
    if(v.ph==='ask')v.line='ตัวอย่างคำถามจากบอท “ของสิ่งนี้เจอในบ้านได้ไหม?”';
    if(v.ph==='chat'&&g.talk){v.line=g.talk.line;v.say=g.talk.say}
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
    let size=game==='duck'?4:game==='spy'?6:game==='bomb'?3:game==='taboo'?5:game==='dice'?4:12,turn=-1,chatAt=0;
    let active;
    function prepare(){
      if(active!==r.g&&r.g){active=r.g;setupRehearsal(r,r.g,me.id)}
      if(r.ph==='arm'&&active.armNo!==r.turnNo){
        active.armNo=r.turnNo;r.end=Math.min(r.end,Date.now()+4000);
        const [topic,examples]=draw(r,'practiceBomb',trainingTopics);
        active.topic=topic;active.pool=examples.split(' ');active.used=[];active.spoke=0;
      }
      if(r.ph==='bomb'&&active.cutNo!==active.n){active.cutNo=active.n;r.end=Math.min(r.end,Date.now()+24000);active.hotAt=Math.min(active.hotAt,Date.now()+8000)}
      if(r.ph==='bomb'&&active.spoke!==r.turnNo){ // บอทพูดคำจริงในหมวด ส่วนคุณเลือกคำเอง มีคำหลอกปนมา
        active.spoke=r.turnNo;
        let left=active.pool.filter(x=>!active.used.includes(x));if(left.length<2){active.used=active.used.slice(-1);left=active.pool.filter(x=>!active.used.includes(x))}
        const word=left[rnd(left.length)];
        if(active.hold===me.id){
          const other=trainingTopics.filter(t=>t[0]!==active.topic).flatMap(t=>t[1].split(' ')).filter(x=>!active.pool.includes(x));
          active.say=shuf([word,active.used.length?active.used[rnd(active.used.length)]:other[0],other[1+rnd(other.length-1)]]);
        }else{active.word=word;active.used.push(word)}
      }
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
      if(a.t==='say'){
        if(r.ph==='bomb'&&r.g.hold===me.id&&r.g.say?.includes(a.v)){
          if(r.g.used.includes(a.v))throw new Error('ซ้ำ! มีคนพูด “'+a.v+'” ไปแล้ว');
          if(!r.g.pool.includes(a.v))throw new Error('“'+a.v+'” ไม่ใช่'+r.g.topic);
          r.g.used.push(a.v);act(r,me.id,{t:'ok',n:r.turnNo});
        }
        if(r.ph==='chat'&&r.g.talk?.say?.includes(a.v)){
          const hit=a.v.includes(r.g.tw[me.id]);
          r.g.talk={line:{who:'คุณ',text:a.v}};chatAt=Date.now()+(hit?5000:3500);
          if(hit){const by=r.P[1];act(r,by.id,{t:'catch',v:{id:me.id,k:r.g.k[me.id]},n:r.turnNo})}
          bump(r);
        }
        return;
      }
      if(a.t==='catch'&&r.ph==='chat'&&a.v){ // กับบอทจับได้เฉพาะตอนหลุดจริง
        const t=r.g.talk;if(!t||t.id!==a.v.id||!t.line.text.includes(r.g.tw[a.v.id]))throw new Error('เขายังไม่ได้พูดคำนั้น');
        act(r,me.id,a);r.g.talk=null;chatAt=Date.now()+3000;bump(r);return;
      }
      if(a.t==='advance'){
        if(['arm','boom','show','open','dayend','chat','ko'].includes(r.ph))tick(r,r.end);
        else if(r.ph==='turn'&&!read().todo){
          while(r.ph==='turn'&&!read().todo)next(r);
        }else if(r.ph==='ask'&&!read().todo)act(r,r.g.ans,{t:'solved',n:r.turnNo});
        return;
      }
      act(r,me.id,a);
      if(a.t==='night'&&!r.completed)all.forEach(wipe);
      if(a.t==='game'&&r.ph==='lobby'){
        size=Math.max(size,GAMES[r.game].min);
        resize();
      }
    }
    function step(now){
      prepare();tick(r,now);prepare();
      if(r.g)for(const p of r.P.slice(1)){const t=r.g.tick.find(x=>x.id===p.id&&x.kind==='drink');if(t&&now-t.at>1800+p.c*350)act(r,p.id,bot(view(r,p.id)))} // บอทจัดการแก้วของตัวเอง
      if(['lobby','result'].includes(r.ph))return;
      if(turn!==r.turnNo){
        turn=r.turnNo;pending.clear();if(r.ph==='chat')chatAt=now+2500}
      if(r.ph==='chat'){
        if(now<chatAt)return;
        const g=r.g,t=g.talk,bots=r.P.slice(1),slipped=t&&t.id&&t.line.text.includes(g.tw[t.id]);
        if(slipped&&!t.missed){ // คุณไม่ทัน บอทอีกตัวจับแทน
          const by=bots.find(p=>p.id!==t.id);t.missed=1;chatAt=now+3500;
          act(r,(by||me).id,{t:'catch',v:{id:t.id,k:g.k[t.id]},n:r.turnNo});return;
        }
        if(t?.say){g.talk=null;chatAt=now+1500;bump(r);return} // ไม่ตอบ ก็รอดไป
        g.beat=(g.beat||0)+1;const who=bots[rnd(bots.length)];
        if(g.beat%3===0){ // ถึงตาคุณพูด มีโอกาสที่คำต้องห้ามของคุณซ่อนอยู่
          const mine=g.tw[me.id],safe=shuf(Object.values(SAY).filter(x=>!x.includes(mine))).slice(0,3);
          if(rnd(4))safe[0]=SAY[mine];
          g.talk={line:{who:who.n,text:draw(r,'talk',TALK)},say:shuf(safe)};chatAt=now+12000;
        }else{
          const own=g.tw[who.id],calm=Object.values(SAY).filter(x=>!x.includes(own));
          g.talk={id:who.id,line:{who:who.n,text:rnd(5)<3?SAY[own]:calm[rnd(calm.length)]}};chatAt=now+6000;
        }
        bump(r);return;
      }
      // Hold the discussion until the human player is ready.
      if(r.ph==='talk'&&read().todo)return;
      const wait=({turn:r.game==="spy"?3400:2050,talk:400,ask:8000,king:3600,bomb:1300,dice:2200,hand:1200,final:3800})[r.ph]||750;
      for(const p of r.P.slice(1)){
        if(r.turnNo!==turn)break;
        const v=view(r,p.id);
        if(!v.todo&&!v.call)continue;
        const key=p.id+'/'+v.todo+!!v.order;
        if(!pending.has(key))pending.set(key,now+wait*(1+Math.random()));
        if(now<pending.get(key))continue;
        const a=bot(v);
        if(a)act(r,p.id,a);
      }
    }
    return {read,play,step,get version(){return r.v}};
  }

  return { practice, ORDERS, fits, finFits, MODES, GAMES, MAX, LEVELS, newRoom, join, act, view, tick, setOn, passHost, bot, rid };
});
