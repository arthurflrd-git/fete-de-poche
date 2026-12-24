/* L'Intrus — les mots secrets, par paires de voisins (proches mais différents), avec les indices des robots. Aucun DOM.
 * Une ligne = niveau, mot = 3 indices | mot voisin = 3 indices. Le 1er indice est le plus vague (il aide aussi l'intrus en difficulté facile).
 * IntrusData.PAIRS [{ i, c, l, w: [mot, voisin], h: [[indices], [indices]] }] · CATS { id: { n, e, v: [indices passe-partout] } }
 */
(function (global) {
  'use strict';
  var CATS = {
    animaux: { n: 'Animaux', e: '🐾', v: ['mignon', 'des poils ?', 'ça mange', 'dehors', 'je l’ai vu en photo'] },
    fruits: { n: 'Fruits et légumes', e: '🍓', v: ['frais', 'au marché', 'ça pousse', 'bon pour toi', 'de saison'] },
    plats: { n: 'À table', e: '🍝', v: ['miam', 'chez ma grand-mère', 'j’en reprends', 'dimanche midi', 'ça se partage'] },
    metiers: { n: 'Métiers', e: '🧰', v: ['du sérieux', 'debout', 'tôt le matin', 'avec les mains', 'utile'] },
    maison: { n: 'À la maison', e: '🏠', v: ['pratique', 'tous les jours', 'tout le monde en a', 'dans un coin', 'à nettoyer'] },
    habits: { n: 'Habits et accessoires', e: '🧦', v: ['ça se porte', 'à la mode', 'dans l’armoire', 'plusieurs couleurs', 'à ma taille'] },
    transports: { n: 'Transports', e: '🚲', v: ['pour voyager', 'plus ou moins vite', 'attention', 'on s’assoit', 'le week-end'] },
    sports: { n: 'Sports', e: '🏅', v: ['fatigant', 'à la télé', 'il faut s’entraîner', 'transpiration', 'à plusieurs'] },
    lieux: { n: 'Lieux', e: '📍', v: ['du monde', 'j’y suis déjà allé', 'le samedi', 'en famille', 'il faut y aller'] },
    nature: { n: 'Nature et météo', e: '🌦️', v: ['dehors', 'joli', 'en photo', 'ça surprend', 'loin d’ici'] },
    loisirs: { n: 'Jeux et loisirs', e: '🎲', v: ['un dimanche', 'pour s’amuser', 'de la patience', 'avec des amis', 'ça détend'] },
    personnages: { n: 'Personnages', e: '🧙', v: ['dans les histoires', 'costume', 'célèbre', 'on y croit', 'au cinéma'] },
    ecole: { n: 'École et bureau', e: '✏️', v: ['sur la table', 'le lundi', 'dans un tiroir', 'ça se perd', 'utile'] },
    fetes: { n: 'Fêtes et souvenirs', e: '🎉', v: ['une fois par an', 'des photos', 'tout le monde est là', 'en famille', 'du bruit'] },
    techno: { n: 'Machines et gadgets', e: '🔌', v: ['ça s’allume', 'il faut du courant', 'moderne', 'ça tombe en panne', 'un bouton'] }
  };
  var RAW = {
    animaux: [
      '1 chat=ronron,moustaches,sieste|chien=fidèle,promenade,laisse', '1 cheval=crinière,galop,selle|âne=têtu,longues oreilles,sentier', '1 lion=roi,crinière,savane|tigre=rayures,jungle,griffes',
      '1 poule=grains,plumes,dimanche|canard=mare,palmes,plumes', '1 souris=petite,grise,trou|hamster=roue,cage,joues', '2 dauphin=intelligent,sauts,mer|requin=dents,aileron,musique inquiétante',
      '2 abeille=fleurs,rayures,travail|guêpe=pique-nique,rayures,aïe', '2 grenouille=saut,verte,étang|crapaud=pas très beau,nuit,jardin', '2 hibou=nuit,grands yeux,sagesse|chauve-souris=nuit,tête en bas,grotte',
      '3 chameau=soif,bosses,désert|lama=laine,montagne,crachat', '3 pingouin=froid,démarche,noir et blanc|phoque=froid,moustaches,glisse', '2 lapin=longues oreilles,terrier,rapide|écureuil=noisettes,queue,arbre'
    ],
    fruits: [
      '1 pomme=croquant,arbre,rouge ou verte|poire=juteux,arbre,forme spéciale', '1 fraise=rouge,panier,chantilly|framboise=rouge,fragile,petits grains', '1 orange=jus,quartiers,hiver|citron=jus,grimace,jaune',
      '1 banane=pelure,jaune,singe|ananas=piquant,jaune,exotique', '1 carotte=orange,râpée,lapin|radis=rose,croque,beurre', '2 melon=été,lourd,tranche|pastèque=été,pépins,énorme',
      '2 courgette=verte,gratin,allongée|concombre=frais,rondelles,allongé', '2 cerise=boucles d’oreilles,noyau,paire|raisin=grappe,automne,grains', '3 pêche=peau douce,noyau,été|abricot=confiture,noyau,orange',
      '2 salade=verte,essorer,feuilles|épinard=vert,force,cuit', '3 aubergine=violette,soleil,brillante|betterave=violette,taches,terre', '2 pomme de terre=éplucher,purée,sous le sol|patate douce=orange,sucrée,purée'
    ],
    plats: [
      '1 pizza=ronde,parts,four|quiche=ronde,parts,œufs', '1 frites=doigts,sel,doré|chips=croustillant,sachet,apéro', '1 crêpe=retourner,ronde,février|gaufre=carreaux,fer,fête foraine',
      '1 glace=froid,boules,été|sorbet=froid,fruits,léger', '1 spaghettis=fourchette,longs,sauce|lasagnes=couches,four,sauce', '2 croissant=matin,beurre,miettes|brioche=matin,moelleux,tête',
      '2 soupe=cuillère,chaud,hiver|purée=écraser,volcan,doux', '2 fondue=pic,partage,montagne|raclette=partage,montagne,poêlons', '2 hamburger=étages,deux mains,sauce|sandwich=pain,pique-nique,deux mains',
      '3 omelette=œufs,poêle,rapide|œuf à la coque=mouillettes,trois minutes,petit chapeau', '3 mousse au chocolat=bulles,cuillère,dessert|crème brûlée=craquer,cuillère,dessert', '2 miel=doré,cuillère,fleurs|confiture=pot,tartine,fruits'
    ],
    metiers: [
      '1 pompier=casque,camion,courage|policier=uniforme,sifflet,voiture', '1 boulanger=nuit,farine,odeur|pâtissier=crème,précision,vitrine', '1 médecin=salle d’attente,écouter,écriture|dentiste=salle d’attente,fauteuil,bouche',
      '1 professeur=tableau,bruit,vacances|directrice d’école=bureau,autorité,couloir', '2 pilote d’avion=ciel,casquette,voyages|astronaute=ciel,scaphandre,rare', '2 coiffeur=miroir,bavarder,ciseaux|maquilleuse=miroir,pinceaux,spectacle',
      '2 jardinier=plantes,bottes,saisons|agriculteur=terre,bottes,saisons', '2 magicien=chapeau,secrets,applaudissements|clown=nez,rires,applaudissements', '3 juge=silence,robe,décision|avocat=robe,parole,défendre',
      '3 plombier=tuyaux,sous l’évier,urgence|électricien=fils,attention les doigts,urgence', '2 facteur=tournée,sacoche,chiens|livreur=tournée,colis,pressé', '3 acteur=rôle,texte,projecteurs|danseur=souplesse,scène,projecteurs'
    ],
    maison: [
      '1 lit=repos,draps,moelleux|canapé=repos,coussins,salon', '1 douche=eau,vite,matin|baignoire=eau,mousse,longtemps', '1 fourchette=pique,table,métal|cuillère=creux,table,soupe',
      '1 lampe=lumière,soir,interrupteur|bougie=lumière,flamme,ambiance', '1 porte=ouvrir,poignée,toc toc|fenêtre=ouvrir,vitre,vue', '2 balai=poussière,manche,sorcière|aspirateur=poussière,bruit,fil',
      '2 frigo=froid,cuisine,minuit|congélateur=très froid,glaçons,oublier', '2 oreiller=tête,plumes,bataille|couette=chaud,plumes,lourd le matin', '2 miroir=reflet,matin,sept ans|tableau=mur,cadre,regarder',
      '3 tapis=pieds,doux,poussière dessous|rideau=tissu,lumière,tirer', '3 casserole=bouillir,manche,couvercle|poêle=grésiller,manche,sauter', '2 escalier=monter,marches,essoufflé|ascenseur=monter,bouton,silence gênant'
    ],
    habits: [
      '1 chaussette=paire,trou,disparition|gant=paire,froid,doigts', '1 chapeau=tête,ombre,élégant|casquette=tête,visière,sport', '1 pantalon=jambes,poches,ourlet|short=jambes,été,genoux',
      '1 écharpe=cou,hiver,tricot|cravate=cou,nœud,sérieux', '2 pull=laine,hiver,gratte|manteau=hiver,boutons,lourd', '2 baskets=lacets,courir,confort|pantoufles=confort,maison,silencieux',
      '2 lunettes=nez,voir,verres|jumelles=voir,loin,oiseaux', '2 maillot de bain=été,eau,mouillé|pyjama=nuit,rayures,dimanche', '2 bague=doigt,brille,promesse|collier=cou,brille,perles',
      '3 sac à dos=épaules,école,lourd|valise=roulettes,départ,lourd', '3 ceinture=taille,trous,boucle|bretelles=épaules,élastique,rétro', '2 parapluie=pluie,oublier,vent|imperméable=pluie,capuche,détective'
    ],
    transports: [
      '1 vélo=pédales,équilibre,casque|trottinette=équilibre,debout,en ville', '1 train=rails,gare,fenêtre|métro=rails,dessous,foule', '1 voiture=volant,embouteillage,ceinture|camion=volant,lourd,autoroute',
      '1 bateau=eau,vagues,ancre|canoë=eau,ramer,rivière', '1 avion=ailes,nuages,passeport|hélicoptère=pales,bruit,sur place', '2 bus=arrêt,ticket,secousses|tramway=arrêt,ticket,rails',
      '2 moto=casque,vent,bruit|scooter=casque,ville,livraison', '2 fusée=compte à rebours,feu,rare|montgolfière=lent,feu,panier', '2 sous-marin=profond,périscope,silence|plongeur=profond,bulles,palmes',
      '3 traîneau=neige,chiens,glisser|luge=neige,descente,glisser', '3 skateboard=figures,quatre roues,genoux|rollers=huit roues,équilibre,genoux', '2 téléphérique=câble,montagne,vue|télésiège=câble,montagne,jambes dans le vide'
    ],
    sports: [
      '1 football=ballon,pieds,onze|rugby=ballon,mains,mêlée', '1 tennis=raquette,filet,balle jaune|badminton=raquette,filet,plume', '1 natation=eau,bonnet,longueurs|plongeon=eau,hauteur,plouf',
      '1 ski=neige,bâtons,descente|patinage=glace,lames,tourner', '1 basket=ballon,panier,grands|volley=ballon,filet,mains', '2 boxe=gants,ring,cloche|judo=ceinture,tapis,chute',
      '2 marathon=long,baskets,ravitaillement|randonnée=long,chaussures,paysage', '2 escalade=mur,corde,vertige|trapèze=voler,hauteur,filet', '2 surf=vague,planche,équilibre|voile=vent,mer,cordes',
      '3 golf=trou,silence,petite balle|pétanque=soleil,boules,petit cochonnet', '3 escrime=masque,touché,blanc|tir à l’arc=cible,flèche,calme', '2 gymnastique=souplesse,poutre,roulade|danse=rythme,souplesse,musique'
    ],
    lieux: [
      '1 plage=sable,serviette,été|piscine=chlore,serviette,plongeoir', '1 cinéma=noir,grand écran,pop-corn|théâtre=rideau,scène,applaudir', '1 école=cour,cloche,cartable|bibliothèque=silence,rayons,emprunter',
      '1 zoo=cages,visite,sauvage|cirque=chapiteau,rires,piste', '1 supermarché=chariot,rayons,caisse|marché=dehors,paniers,crier', '2 restaurant=carte,addition,serveur|cantine=plateau,file,bruit',
      '2 aéroport=valises,départ,attente|gare=quai,départ,attente', '2 château=tours,roi,visite|musée=silence,visite,gardien', '2 camping=tente,moustiques,douche commune|hôtel=clé,étoiles,petit déjeuner',
      '3 phare=lumière,mer,escaliers|clocher=ça sonne,village,haut', '3 grotte=sombre,écho,humide|cave=sombre,bouteilles,araignées', '2 parc d’attractions=file,cris,barbe à papa|aire de jeux=toboggan,cris,parents assis'
    ],
    nature: [
      '1 soleil=chaud,jaune,été|lune=nuit,ronde parfois,calme', '1 pluie=gouttes,flaques,gris|neige=blanc,silence,flocons', '1 montagne=haut,neige,respirer|colline=douce,herbe,monter',
      '1 mer=salé,vagues,bleu|lac=calme,eau douce,barque', '1 arbre=racines,feuilles,ombre|buisson=feuilles,bas,cachette', '2 orage=bruit,nuit,compter les secondes|tempête=vent,volets,vagues',
      '2 volcan=chaud,fumée,réveil|geyser=chaud,jet,attendre', '2 désert=sable,soif,mirage|dune=sable,monter,vent', '2 rivière=courant,cailloux,pêche|cascade=tomber,bruit,photo',
      '3 brouillard=blanc,ralentir,mystère|nuage=blanc,formes,flotter', '3 étoile filante=vœu,rapide,été|comète=queue,rare,espace', '2 rose=épines,parfum,amour|tulipe=bulbe,printemps,champ'
    ],
    loisirs: [
      '1 puzzle=morceaux,patience,image|cubes=empiler,enfance,tomber', '1 échecs=réfléchir,roi,noir et blanc|dames=réfléchir,pions,noir et blanc', '1 lecture=pages,calme,histoire|bande dessinée=bulles,images,histoire',
      '1 guitare=cordes,feu de camp,doigts|piano=touches,doigts,assis', '1 cache-cache=compter,silence,trouver|chat perché=courir,hauteur,toucher', '2 karaoké=micro,oser,refrain|chorale=ensemble,refrain,répétition',
      '2 photographie=souvenir,sourire,lumière|peinture=couleurs,pinceau,taches', '2 pêche à la ligne=patience,eau,silence|chasse au trésor=carte,chercher,équipe', '2 tricot=aiguilles,laine,mamie|couture=aiguille,fil,machine',
      '3 jonglage=balles,adresse,cirque|yoyo=ficelle,monter descendre,poche', '3 origami=papier,plier,grue|collage=papier,ciseaux,doigts qui collent', '2 trampoline=sauter,élastique,cheveux en l’air|balançoire=pousser,cheveux au vent,haut'
    ],
    personnages: [
      '1 sorcière=nez,balai,ricaner|fée=baguette,ailes,vœux', '1 pirate=mer,trésor,perroquet|corsaire=mer,drapeau,abordage', '1 fantôme=drap,mur,bouh|vampire=nuit,dents,cape',
      '1 roi=couronne,trône,ordres|prince=cheval,couronne,charmant', '1 robot=métal,obéir,bip|extraterrestre=vert,soucoupe,planète', '2 ogre=faim,grand,bottes|géant=grand,pas lourds,nuages',
      '2 chevalier=armure,tournoi,château|mousquetaire=épée,chapeau,plume', '2 père Noël=rouge,cadeaux,décembre|petite souris=dent,oreiller,pièce', '2 dragon=feu,écailles,grotte|dinosaure=écailles,très vieux,musée',
      '3 sirène=mer,chant,queue|naïade=eau,légende,cheveux', '3 lutin=petit,farces,bonnet|nain de jardin=petit,immobile,bonnet', '2 super-héros=cape,sauver,secret|espion=secret,gadgets,discret'
    ],
    ecole: [
      '1 crayon=mine,tailler,écrire|stylo=encre,capuchon,écrire', '1 gomme=effacer,miettes,petite|correcteur blanc=effacer,sécher,pinceau', '1 cahier=pages,lignes,couverture|classeur=anneaux,feuilles,intercalaires',
      '1 règle=droit,mesurer,trait|équerre=angle,trait,triangle', '1 récréation=cour,cris,goûter|vacances=longtemps,soleil,attendre', '2 dictée=écouter,fautes,silence|récitation=par cœur,debout,poème',
      '2 agrafeuse=clac,papiers,vide au mauvais moment|perforatrice=trous,confettis,papiers', '2 réunion=table,bâiller,horloge|examen=silence,horloge,stress', '2 calculatrice=chiffres,touches,tricher|chronomètre=chiffres,vite,bouton',
      '3 colle=tubes,doigts,bricolage|ruban adhésif=rouleau,trouver le bout,transparent', '3 trombone=papiers,petit,tordre|punaise=mur,petite,aïe', '2 cartable=lourd,dos,rentrée|trousse=fermeture,crayons,petite'
    ],
    fetes: [
      '1 anniversaire=bougies,âge,gâteau|Noël=sapin,cadeaux,famille', '1 mariage=robe,oui,danser|baptême=bébé,dragées,église', '1 carnaval=masques,défilé,confettis|Halloween=masques,bonbons,citrouille',
      '1 feu d’artifice=nuit,oh !,couleurs|pétard=bruit,sursaut,mèche', '1 cadeau=papier,ruban,surprise|carte postale=timbre,vacances,trois lignes', '2 crémaillère=nouveau,amis,cartons|pendaison de tableau=mur,marteau,de travers',
      '2 bal=danse,robe,orchestre|discothèque=danse,lumières,fort', '2 galette des rois=fève,couronne,janvier|bûche=dessert,décembre,roulée', '2 poisson d’avril=blague,dos,papier|farce=blague,rire,coussin péteur',
      '3 discours=papier,toussoter,verre levé|toast=verre levé,phrase,santé', '3 photo de classe=rangs,sourire,yeux fermés|selfie=bras tendu,sourire,soi-même', '2 pique-nique=nappe,fourmis,herbe|barbecue=fumée,braises,tablier'
    ],
    techno: [
      '1 téléphone=sonner,poche,écran|tablette=écran,doigts,grand', '1 télévision=canapé,écran,chaînes|ordinateur=écran,clavier,travail', '1 réveil=matin,détester,sonner|horloge=mur,aiguilles,tic-tac',
      '1 lave-linge=tourner,chaussettes,mousse|lave-vaisselle=assiettes,ranger,vapeur', '1 grille-pain=matin,sauter,miettes|four=chaud,cuisine,minuteur', '2 appareil photo=souvenir,clic,flash|caméra=filmer,moteur,action',
      '2 casque audio=oreilles,musique,seul au monde|enceinte=fort,musique,voisins', '2 drone=voler,hélices,filmer|cerf-volant=voler,vent,ficelle', '2 ventilateur=été,tourner,air|climatisation=été,froid,télécommande',
      '3 télécommande=piles,perdue,coussins|manette de jeu=pouces,partie,câble', '3 imprimante=papier,bourrage,couleur|photocopieuse=papier,lumière,double', '2 perceuse=bruit,mur,voisins|marteau=clou,pouce,taper'
    ]
  };
  var PAIRS = [];
  Object.keys(RAW).forEach(function (c) {
    RAW[c].forEach(function (line) {
      var l = +line[0], ab = line.slice(2).split('|').map(function (x) { var q = x.split('='); return [q[0], q[1].split(',')]; });
      PAIRS.push({ i: PAIRS.length, c: c, l: l, w: [ab[0][0], ab[1][0]], h: [ab[0][1], ab[1][1]] });
    });
  });
  // phrases de la révélation
  var TXT = {
    fuite: ['L’intrus file par la fenêtre !', 'Le vrai coupable court toujours.', 'Vous avez interrogé la mauvaise personne.', 'Affaire classée. Mal classée.', 'L’intrus vous remercie de votre visite.'],
    pris: ['Pris la main dans le sac !', 'Les menottes, s’il vous plaît.', 'Le masque est tombé !', 'Quel flair, quelle équipe !', 'Rien n’échappe à la brigade.'],
    sauve: ['Pris sur le fait… mais le mot est trouvé !', 'Une pirouette, et l’intrus s’en sort !', 'L’intrus avait deviné le mot : relaxé !', 'Libéré pour bon flair.'],
    egal: ['Égalité ! Le doute profite à l’intrus.', 'La brigade n’est pas d’accord : l’intrus en profite.']
  };
  global.IntrusData = { CATS: CATS, PAIRS: PAIRS, TXT: TXT };
})(typeof window !== 'undefined' ? window : globalThis);
