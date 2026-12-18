(() => {
  const translations = [
    ["مصلحة التجهيز والبيئة والتعمير والصفقات", "Service de l’équipement, de l’environnement, de l’urbanisme et des marchés"],
    ["مصلحةالحالة  المدنية والمصادقة على الوثائق", "Service de l’état civil et de la légalisation des documents"],
    ["مصلحة الحالة المدنية والمصادقة على الوثائق", "Service de l’état civil et de la légalisation des documents"],
    ["مصلحة الشؤون القانونية والاجتماعية والثقافية", "Service des affaires juridiques, sociales et culturelles"],
    ["مصلحة الممتلكات والآليات والأشغال والصيانة", "Service du patrimoine, des équipements, des travaux et de la maintenance"],
    ["مصلحة الموارد المالية", "Service des ressources financières"],
    ["مصلحة الميزانية والمحاسبة والموارد البشرية", "Service du budget, de la comptabilité et des ressources humaines"],
    ["الجماعة الحضرية جرسيف", "Commune urbaine de Guercif"],
    ["الجماعة الحضرية", "Commune urbaine"],
    ["البوابة الرقمية الرسمية", "Portail numérique officiel"],
    ["البوابة الرقمية", "portail numérique"],
    ["لحجز المواعيد", "de prise de rendez-vous"],
    ["مرحبا بكم في", "Bienvenue sur le"],
    ["تضع بين أيديكم منصة رقمية متكاملة لحجز مواعيدكم", "met à votre disposition une plateforme numérique complète pour prendre vos rendez-vous"],
    ["الإدارية بكل سهولة ويسر دون الحاجة إلى الانتظار", "administratifs facilement et sans attente"],
    ["تضع بين يديكم منصة رقمية متكاملة لحجز مواعيدكم", "met à votre disposition une plateforme numérique complète pour prendre vos rendez-vous"],
    ["الجماعة الحضرية جرسيف تضع بين يديكم منصة رقمية متكاملة لحجز مواعيدكم", "La Commune urbaine de Guercif met à votre disposition une plateforme numérique complète pour prendre vos rendez-vous"],
    ["الإدارية بكل سهولة ويسر دون الحاجة إلى الانتظار", "administratifs facilement et sans attente"],
    ["اضغط هنا لاختيار المصلحة وحجز الموعد", "Cliquez ici pour choisir un service et prendre rendez-vous"],
    ["الدخول إلى الفضاء الإداري", "Accéder à l’espace administratif"],
    ["خدمة رقمية", "Service numérique"],
    ["مصالح متاحة", "Services disponibles"],
    ["المملكة المغربية", "Royaume du Maroc"],
    ["شعار الجماعة الحضرية جرسيف", "Logo de la Commune urbaine de Guercif"],
    ["احجز موعد", "Prendre rendez-vous"],
    ["احجز موعدًا", "Prendre rendez-vous"],
    ["احجز موعدك", "Prenez rendez-vous"],
    ["اختر خدمتك", "Choisissez votre service"],
    ["المصالح الإدارية المتاحة", "Services administratifs disponibles"],
    ["اختر المصلحة المناسبة واحجز موعدك في دقائق معدودة عبر البوابة الرقمية", "Choisissez le service adapté et prenez rendez-vous en quelques minutes sur le portail numérique"],
    ["ملاحظة: المصالح المؤشر عليها بـ «دخول مباشر» لا تتطلب حجز موعد مسبق، يمكنكم التوجه إليها مباشرة خلال أوقات العمل.", "Remarque : les services indiqués « Accès direct » ne nécessitent pas de rendez-vous. Vous pouvez vous y présenter pendant les heures d’ouverture."],
    ["حجز موعد", "Prise de rendez-vous"],
    ["يرجى إدخال معلوماتكم للحصول على تذكرة الموعد.", "Veuillez saisir vos informations pour obtenir votre ticket de rendez-vous."],
    ["المصلحة", "Service"],
    ["جاري التحميل...", "Chargement…"],
    ["اختر المصلحة...", "Choisissez un service…"],
    ["الاسم الكامل", "Nom complet"],
    ["رقم البطاقة الوطنية (CIN)", "Numéro de carte nationale (CIN)"],
    ["رقم البطاقة الوطنية", "Numéro de carte nationale"],
    ["اليوم", "Date"],
    ["الوقت المتاح", "Créneau disponible"],
    ["جاري التحقق من الأوقات المتاحة...", "Vérification des créneaux disponibles…"],
    ["لا توجد أوقات معرّفة لهذه المصلحة.", "Aucun créneau n’est défini pour ce service."],
    ["هذا اليوم عطلة أو غير متاح لهذه المصلحة. يرجى اختيار يوم آخر.", "Ce jour est férié ou indisponible pour ce service. Veuillez choisir un autre jour."],
    ["تعذر تحميل المصالح، حاول مرة أخرى.", "Impossible de charger les services. Veuillez réessayer."],
    ["تعذر تحميل المصالح، حاول مرة أخرى.", "Impossible de charger les services. Veuillez réessayer."],
    ["تعذر تحميل الأوقات (slots).", "Impossible de charger les créneaux."],
    ["تعذر إتمام الحجز. حاول مرة أخرى.", "Impossible de finaliser la réservation. Veuillez réessayer."],
    ["عذرًا، هذا الوقت امتلأ للتو. يرجى اختيار وقت آخر.", "Désolé, ce créneau vient d’être complet. Veuillez en choisir un autre."],
    ["تعذر إنشاء التذكرة.", "Impossible de créer le ticket."],
    ["يرجى اختيار المصلحة.", "Veuillez choisir un service."],
    ["يرجى إدخال الاسم الكامل.", "Veuillez saisir votre nom complet."],
    ["يرجى إدخال رقم البطاقة الوطنية.", "Veuillez saisir votre numéro de carte nationale."],
    ["يرجى اختيار اليوم.", "Veuillez choisir une date."],
    ["يرجى اختيار الوقت المتاح.", "Veuillez choisir un créneau disponible."],
    ["الاسم الكامل غير صالح.", "Le nom complet n’est pas valide."],
    ["رقم البطاقة الوطنية غير صالح.", "Le numéro de carte nationale n’est pas valide."],
    ["تذكرة الموعد", "Ticket de rendez-vous"],
    ["لم يتم العثور على التذكرة.", "Ticket introuvable."],
    ["التاريخ", "Date"],
    ["الوقت", "Heure"],
    ["الحالة", "Statut"],
    ["مؤكد", "Confirmé"],
    ["متأخر", "En retard"],
    ["تم الحضور", "Présent"],
    ["حضر", "Présent"],
    ["ملغى", "Annulé"],
    ["تم إلغاء هذه التذكرة تلقائيًا بسبب تجاوز مدة الانتظار المسموحة.", "Ce ticket a été annulé automatiquement car le délai d’attente autorisé a été dépassé."],
    ["تنبيه: أي تأخير يتجاوز 20 دقيقة بعد الساعة", "Attention : tout retard de plus de 20 minutes après"],
    ["سيؤدي إلى تصنيف التذكرة كـ«متأخر»،", "entraînera le statut « En retard », "],
    ["وأي تأخير يتجاوز ساعة كاملة سيؤدي إلى إلغائها تلقائيًا.", "et tout retard supérieur à une heure entraînera son annulation automatique."],
    ["طباعة التذكرة", "Imprimer le ticket"],
    ["لوحة الموظف", "Espace agent"],
    ["تسجيل الخروج", "Déconnexion"],
    ["مواعيد اليوم", "Rendez-vous du jour"],
    ["الكل", "Tous"],
    ["مؤكد", "Confirmé"],
    ["متأخر", "En retard"],
    ["حضر", "Présent"],
    ["ملغى", "Annulé"],
    ["بحث برقم التذكرة، CIN أو الاسم...", "Rechercher par numéro de ticket, CIN ou nom…"],
    ["الاسم الكامل", "Nom complet"],
    ["رقم التذكرة", "Numéro du ticket"],
    ["إجراء", "Action"],
    ["إجراءات", "Actions"],
    ["لا توجد مواعيد لعرضها.", "Aucun rendez-vous à afficher."],
    ["تسجيل الحضور", "Enregistrer la présence"],
    ["تعذر تسجيل الحضور، حاول مرة أخرى.", "Impossible d’enregistrer la présence. Veuillez réessayer."],
    ["لوحة السوبر أدمين", "Tableau de bord administrateur"],
    ["لوحة التحكم", "Tableau de bord"],
    ["الإحصائيات", "Statistiques"],
    ["المصالح", "Services"],
    ["الأوقات والسعة", "Créneaux et capacité"],
    ["الموظفون", "Agents"],
    ["طلبات التفعيل", "Demandes d’activation"],
    ["تاريخ الإنشاء", "Date de création"],
    ["رفض / حذف", "Refuser / supprimer"],
    ["لا توجد طلبات تفعيل معلّقة.", "Aucune demande d’activation en attente."],
    ["تعذر تفعيل الحساب. حاول مرة أخرى.", "Impossible d'activer le compte. Veuillez réessayer."],
    ["تعذر حذف الطلب. حاول مرة أخرى.", "Impossible de supprimer la demande. Veuillez réessayer."],
    ["هل تريد رفض هذا الطلب وحذف ملف الموظف؟", "Refuser cette demande et supprimer le profil de l'agent ?"],
    ["الإجمالي", "Total"],
    ["الحضور", "Présences"],
    ["الملغاة", "Annulés"],
    ["نسبة الحضور", "Taux de présence"],
    ["إضافة مصلحة", "Ajouter un service"],
    ["نوع الدخول", "Mode d’accès"],
    ["مفعّلة", "Activée"],
    ["معطّلة", "Désactivée"],
    ["تعديل", "Modifier"],
    ["تعطيل", "Désactiver"],
    ["تفعيل", "Activer"],
    ["حذف", "Supprimer"],
    ["اختر المصلحة", "Choisissez un service"],
    ["وقت جديد", "Nouveau créneau"],
    ["السعة", "Capacité"],
    ["السعة القصوى", "Capacité maximale"],
    ["إضافة وقت", "Ajouter un créneau"],
    ["اسم المصلحة", "Nom du service"],
    ["الدور", "Rôle"],
    ["موظف", "Agent"],
    ["سوبر أدمين", "Super administrateur"],
    ["المصلحة (بالنسبة للموظف العادي)", "Service (pour un agent)"],
    ["الاسم", "Nom"],
    ["مفعّل", "Activé"],
    ["معطّل", "Désactivé"],
    ["جاري التحميل...", "Chargement…"],
    ["تعذر تحميل الإحصائيات.", "Impossible de charger les statistiques."],
    ["إجمالي المواعيد", "Nombre total de rendez-vous"],
    ["في الانتظار", "En attente"],
    ["لا توجد بيانات بعد.", "Aucune donnée pour le moment."],
    ["بحجز مسبق", "Sur rendez-vous"],
    ["دخول مباشر", "Accès direct"],
    ["بدون حجز", "sans rendez-vous"],
    ["لا توجد مصالح.", "Aucun service."],
    ["تعديل المصلحة", "Modifier le service"],
    ["إضافة مصلحة", "Ajouter un service"],
    ["تتطلب حجز موعد مسبق", "Nécessite un rendez-vous préalable"],
    ["أيام العمل", "Jours ouvrés"],
    ["الاثنين", "Lundi"],
    ["الثلاثاء", "Mardi"],
    ["الأربعاء", "Mercredi"],
    ["الخميس", "Jeudi"],
    ["الجمعة", "Vendredi"],
    ["السبت", "Samedi"],
    ["الأحد", "Dimanche"],
    ["ساعات العمل العادية", "Heures d’ouverture habituelles"],
    ["ساعات يوم الجمعة", "Heures d’ouverture du vendredi"],
    ["من", "De"],
    ["إلى", "À"],
    ["حفظ", "Enregistrer"],
    ["إلغاء", "Annuler"],
    ["اسم المصلحة غير صالح.", "Le nom du service n’est pas valide."],
    ["ساعات العمل غير صالحة.", "Les heures d’ouverture ne sont pas valides."],
    ["يجب أن تكون ساعة البداية قبل ساعة النهاية.", "L’heure de début doit précéder l’heure de fin."],
    ["تعذر الحفظ.", "Impossible d’enregistrer."],
    ["متأكد من حذف هذه المصلحة؟ سيتم حذف الأوقات المرتبطة بها.", "Voulez-vous vraiment supprimer ce service ? Les créneaux associés seront également supprimés."],
    ["اختر مصلحة.", "Choisissez un service."],
    ["تعذر التحميل.", "Impossible de charger les données."],
    ["لا توجد أوقات لهذه المصلحة.", "Aucun créneau pour ce service."],
    ["تم الحفظ.", "Enregistré."],
    ["حذف هذا الوقت؟", "Supprimer ce créneau ?"],
    ["يرجى اختيار المصلحة والوقت.", "Veuillez choisir un service et un créneau."],
    ["السعة يجب أن تكون رقماً بين 1 و100.", "La capacité doit être un nombre compris entre 1 et 100."],
    ["هذا الوقت موجود بالفعل لهذه المصلحة.", "Ce créneau existe déjà pour ce service."],
    ["لا يوجد موظفون بعد.", "Aucun agent pour le moment."],
    ["تسجيل موظف يدويًا", "Ajouter un agent manuellement"],
    ["أنشئ حساب Auth للإدارة قبل إدخال الموظف هنا، ثم فعّله واربطه بمصلحة.", "Créez un compte Auth dans l’administration avant d’ajouter l’agent ici, puis activez-le et associez-le à un service."],
    ["User UID (اختياري، فقط للإدخال اليدوي)", "UID utilisateur (facultatif, saisie manuelle uniquement)"],
    ["معرّف المستخدم غير صالح.", "L’identifiant utilisateur n’est pas valide."],
    ["تعديل موظف", "Modifier l’agent"],
    ["الحساب مفعّل", "Compte activé"],
    ["يرجى ملء الحقول المطلوبة.", "Veuillez remplir les champs obligatoires."],
    ["يجب ربط الموظف بمصلحة.", "L’agent doit être associé à un service."],
    ["السوبر أدمين لا يرتبط بمصلحة.", "Le super administrateur ne peut pas être associé à un service."],
    ["تعذر الحفظ. تأكد من أن الـ UID صحيح وغير مستعمل من قبل.", "Impossible d’enregistrer. Vérifiez que l’UID est correct et n’est pas déjà utilisé."],
    ["مرحبًا", "Bonjour"],
    ["المملكة المغربية", "Royaume du Maroc"],
    ["فضاء الموظفين", "Espace agents"],
    ["تسجيل الدخول مخصص للموظفين والإدارة فقط.", "La connexion est réservée aux agents et à l’administration."],
    ["ليس لديك حساب؟", "Vous n’avez pas de compte ?"],
    ["إنشاء حساب موظف", "Créer un compte agent"],
    ["البريد الإلكتروني", "Adresse e-mail"],
    ["كلمة السر", "Mot de passe"],
    ["كلمة السر (8 أحرف على الأقل)", "Mot de passe (8 caractères minimum)"],
    ["تأكيد كلمة السر", "Confirmer le mot de passe"],
    ["إنشاء الحساب", "Créer le compte"],
    ["جاري إنشاء الحساب...", "Création du compte…"],
    ["تسجيل الدخول", "Se connecter"],
    ["جاري التحقق...", "Vérification…"],
    ["يرجى إدخال البريد الإلكتروني وكلمة السر.", "Veuillez saisir votre adresse e-mail et votre mot de passe."],
    ["البريد الإلكتروني أو كلمة السر غير صحيحة.", "L’adresse e-mail ou le mot de passe est incorrect."],
    ["تعذر التحقق من صلاحيات الحساب.", "Impossible de vérifier les autorisations du compte."],
    ["حسابك غير مسجل في قائمة الموظفين.", "Votre compte ne figure pas dans la liste des agents."],
    ["حسابك في انتظار التفعيل من قبل الإدارة.", "Votre compte est en attente d'activation par l'administration."],
    ["حدث خطأ غير متوقع، حاول مجدداً.", "Une erreur inattendue s’est produite. Veuillez réessayer."],
    ["تسجيل حساب موظف", "Créer un compte agent"],
    ["تسجيل حساب موظف جديد", "Créer un nouveau compte agent"],
    ["بعد التسجيل، يجب على الإدارة تفعيل حسابك وربطه بمصلحتك.", "Après l’inscription, l’administration devra activer votre compte et l’associer à votre service."],
    ["إنشاء حسابات الموظفين متاح للإدارة المخولة فقط. يرجى التواصل مع السوبر أدمين.", "La création de comptes agents est réservée à l’administration autorisée. Veuillez contacter le super administrateur."],
    ["العربية", "Arabe"],
    ["اللغة", "Langue"],
  ];

  const arabicToFrench = new Map(translations);
  const frenchToArabic = new Map(translations.map(([arabic, french]) => [french, arabic]));
  const sortedKeys = (map) => [...map.keys()].sort((a, b) => b.length - a.length);

  function translate(value, language) {
    const dictionary = language === "fr" ? arabicToFrench : frenchToArabic;
    for (const source of sortedKeys(dictionary)) {
      value = value.split(source).join(dictionary.get(source));
    }
    return value;
  }

  function translateNode(node, language) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.parentElement?.closest("[data-i18n-skip]")) return;
      node.nodeValue = translate(node.nodeValue, language);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.closest("[data-i18n-skip]")) return;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, {
      acceptNode(textNode) {
        return textNode.parentElement?.closest("[data-i18n-skip]")
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT;
      },
    });
    let textNode;
    while ((textNode = walker.nextNode())) {
      textNode.nodeValue = translate(textNode.nodeValue, language);
    }
    for (const element of [node, ...node.querySelectorAll("*")]) {
      for (const attribute of ["placeholder", "title", "alt"]) {
        if (element.hasAttribute(attribute)) {
          element.setAttribute(attribute, translate(element.getAttribute(attribute), language));
        }
      }
    }
  }

  let language = "ar";
  try {
    language = localStorage.getItem("site-language") === "fr" ? "fr" : "ar";
  } catch (error) {
    console.warn("Language preference could not be read from local storage.", error);
  }

  function applyLanguage(nextLanguage) {
    language = nextLanguage === "fr" ? "fr" : "ar";
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    translateNode(document.body, language);
    document.title = translate(document.title, language);
    select.value = language;
    try {
      localStorage.setItem("site-language", language);
    } catch (error) {
      console.warn("Language preference could not be saved to local storage.", error);
    }
  }

  document.documentElement.lang = language;
  document.documentElement.dir = language === "ar" ? "rtl" : "ltr";

  const picker = document.createElement("div");
  picker.className = "language-picker";
  picker.setAttribute("data-i18n-skip", "");
  const label = document.createElement("label");
  label.htmlFor = "siteLanguage";
  label.textContent = language === "ar" ? "اللغة" : "Langue";
  const select = document.createElement("select");
  select.id = "siteLanguage";
  select.setAttribute("aria-label", "Language");
  select.innerHTML = '<option value="ar">العربية</option><option value="fr">Français</option>';
  select.value = language;
  picker.append(label, select);
  document.body.append(picker);

  select.addEventListener("change", () => {
    const currentLabel = select.value === "fr" ? "Langue" : "اللغة";
    label.textContent = currentLabel;
    applyLanguage(select.value);
  });

  const observer = new MutationObserver((records) => {
    observer.disconnect();
    for (const record of records) {
      if (record.type === "characterData") {
        translateNode(record.target, language);
      } else {
        record.addedNodes.forEach((node) => translateNode(node, language));
        if (record.type === "attributes") translateNode(record.target, language);
      }
    }
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "title", "alt"],
    });
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["placeholder", "title", "alt"],
  });

  if (language === "fr") {
    translateNode(document.body, language);
    document.title = translate(document.title, language);
  }
})();
