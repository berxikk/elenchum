-- ============================================================================
-- seed.sql — Başlangıç Türkçe Münazara Konu Havuzu (Zıt Kutuplu Tez / Antitez)
-- ============================================================================

insert into public.topics (category, title, pro_position, con_position, description) values
(
  'teknoloji',
  'Yapay zeka tarafından üretilen eserler gerçek sanat sayılmalı mıdır?',
  'Evet: Sanat eseri izleyicide uyandırdığı etki ve estetik değerle ölçülür; yapay zeka da fotoğraf makinesi gibi yeni bir sanat aracıdır.',
  'Hayır: Sanat, insan bilincinin, yaşanmışlığının ve niyetinin dışavurumudur; istatistiksel örüntü üretimi sanat değildir.',
  'Üretken yapay zeka modellerinin görsel, müzik ve edebiyat üretimindeki yeri üzerine estetik ve felsefi tartışma.'
),
(
  'toplum',
  '16 yaş altına sosyal medya kullanımı yasal olarak yasaklanmalı mıdır?',
  'Evet: Algoritmik akışlar çocukların dikkat süresini ve ruh sağlığını kanıtlanmış biçimde zedeliyor; yaş sınırı kamusal bir zorunluluktur.',
  'Hayır: Yasaklar dijital okuryazarlığı geciktirir ve çocukları denetimsiz alanlara iter; çözüm ebeveyn rehberliği ve platform düzenlemesidir.',
  'Gençlerin dijital dünyada korunması ile ifade/erişim özgürlüğü arasındaki denge.'
),
(
  'ekonomi',
  'Evrensel Temel Gelir (UBI) tüm vatandaşlara koşulsuz uygulanmalı mıdır?',
  'Evet: Otomasyon çağında yoksulluğu bitirir, insanlara yaratıcı işler ve eğitim için ekonomik güvence sağlar.',
  'Hayır: Çalışma motivasyonunu düşürür, enflasyonu tetikler ve sınırlı kamu kaynaklarını gerçekten ihtiyacı olmayanlara da dağıtır.',
  'Yapay zeka ve otomasyonun işgücüne etkisi bağlamında koşulsuz temel gelir modeli.'
),
(
  'felsefe',
  'Özgür irade gerçek midir, yoksa deterministik bir yanılsama mıdır?',
  'Gerçektir: İnsanlar biyolojik ve çevresel etkilere rağmen bilinçli muhakeme ile farklı eylemleri seçme kapasitesine sahiptir.',
  'Yanılsamadır: Her karar, kontrolümüz dışındaki genetik, nörolojik ve çevresel nedenlerin zorunlu bir sonucudur.',
  'Nörobilim ve ahlaki sorumluluk ışığında özgür irade tartışması.'
),
(
  'teknoloji',
  'Okullarda ödev ve sınavlarda yapay zeka kullanımına tamamen izin verilmeli midir?',
  'Evet: Hesap makinesi gibi yapay zeka da kalıcı bir araçtır; eğitim ezber yerine yapay zeka ile eleştirel üretim üzerine kurulmalıdır.',
  'Hayır: Temel okuma, yazma ve mantık kurma becerileri yapay zeka olmadan kazanılmadan bu araçları kullanmak bilişsel tembellik yaratır.',
  'Eğitim sisteminin üretken yapay zekaya nasıl uyum sağlaması gerektiği.'
),
(
  'toplum',
  'Uzaktan çalışma (remote work) ofis çalışmasından daha verimli ve sağlıklıdır.',
  'Katılıyorum: Ulaşım stresini yok eder, derin odaklanmayı artırır ve iş-yaşam dengesini güçlendirir.',
  'Katılmıyorum: Ekip kültürünü, spontane işbirliğini ve genç çalışanların mentorluk öğrenimini zayıflatır.',
  'Modern çalışma hayatında fiziksel ofis ile uzaktan çalışma modellerinin karşılaştırılması.'
),
(
  'bilim',
  'İnsan genetiğinde kalıtsal hastalıklar dışındaki iyileştirmelere (CRISPR) izin verilmeli midir?',
  'Evet: İnsan zekasını, bağışıklığını ve yaşam kalitesini artırmak bilimin doğal ve etik bir hedefidir.',
  'Hayır: Genetik eşitsizlik ve "tasarım bebekler" yoluyla toplumsal sınıfları biyolojik olarak kalıcı hale getirir.',
  'Gen düzenleme teknolojilerinin etik sınırları.'
),
(
  'ekonomi',
  'Haftada 4 gün çalışma modeli tüm sektörlerde standart haline getirilmelidir.',
  'Evet: Tükenmişliği azaltır, çalışan bağlılığını ve saatlik verimliliği artırarak ekonomik çıktıyı korur.',
  'Hayır: Hizmet, üretim ve küçük işletmelerde maliyetleri katlar, rekabet gücünü ve hizmet erişilebilirliğini düşürür.',
  'Çalışma saatlerinin kısaltılmasının makroekonomik ve sosyal sonuçları.'
),
(
  'felsefe',
  'Ahlaki doğrular evrensel midir, yoksa kültürlere göre göreceli midir?',
  'Evrenseldir: İnsan hakları ve zarar vermeme gibi temel ilkeler zaman ve kültürden bağımsız nesnel doğrulardır.',
  'Görecelidir: Ahlak, toplumların hayatta kalma ve birlikte yaşama pratiklerinden doğar; tek bir mutlak çerçeve dayatılamaz.',
  'Etik felsefesinde ahlaki gerçekçilik ile kültürel görecelik çatışması.'
),
(
  'teknoloji',
  'Açık kaynak (open-source) büyük yapay zeka modelleri serbestçe yayınlanmalı mıdır?',
  'Evet: Gücün birkaç dev şirkette tekelleşmesini önler, şeffaflığı ve akademik güvenliği hızlandırır.',
  'Hayır: Kötü niyetli aktörlerin siber saldırı ve dezenformasyon için gelişmiş modellere sınırsız erişmesine yol açar.',
  'Yapay zeka güvenliği ile bilimsel açıklık arasındaki gerilim.'
),
(
  'toplum',
  'Üniversite eğitimi herkes için tamamen ücretsiz ve sınavsız mı olmalıdır?',
  'Evet: Eğitim temel bir insan hakkıdır; fırsat eşitliği için maddi ve eleme engelleri kaldırılmalıdır.',
  'Hayır: Kaynaklar sınırlıdır; seçici olmayan sistem eğitim kalitesini düşürür ve diploma enflasyonu yaratır.',
  'Yükseköğretim politikaları ve liyakat dengesi.'
),
(
  'bilim',
  'Uzay kolonizasyonuna ayrılan milyarlarca dolar yerine önce Dünya sorunları çözülmelidir.',
  'Evet: İklim krizi ve yoksulluk acildir; başka gezegen hayalleri Dünya üzerindeki sorumluluktan kaçıştır.',
  'Hayır: Uzay araştırmaları Dünya için kritik teknolojiler üretir ve insanlığın uzun vadeli sigortasıdır.',
  'Bilimsel bütçe öncelikleri ve insanlığın geleceği.'
);
