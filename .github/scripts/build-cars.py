# Reads the OpenEV Data layered JSON files (data only; none of the repository's code is run) and writes a compact cars.json.
# With an earlier cars.json in place of the data set's folder, it writes that one again with the table below.
import json, os, sys, glob, copy, re, datetime, unicodedata
src = sys.argv[1]; out = sys.argv[2]

# OpenEV Data has no Kia, no Opel, no Zoe, e-Golf, e-up! or i3 and only 2023-2025, and much of what it says about cars sold in Europe
# belongs to another version (Megane E-Tech 38 kWh, e-C3 200 km). The cars drivers in our countries have are therefore listed here, from
# the makers' published figures: usable kWh, longest WLTP range in km, most kW on DC and on AC. Checked 22.12.2026 against the market
# overview of the Austrian motoring club (oeamtc.at) and ev-database.org.
# A line: car | first and last year sold ("2024-": still on sale) | kWh km DC AC. After that, "ac": this car cannot charge on DC,
# "chademo": it needs that plug, "nedc": the old test cycle. Two lines with one name: the car changed that year.
# A make with * keeps the data set's other cars, except those that begin with a name after "-".
OWN = '''
Abarth
500e | 2023- | 37.8 265 85 11
600e | 2024- | 50.8 334 100 11

Alfa Romeo
Junior Elettrica | 2024- | 50.8 410 100 11
Junior Elettrica Veloce | 2024- | 50.8 344 100 11

Alpine
A290 | 2024- | 52 380 100 11
A390 | 2025- | 89 551 150 11

Audi
A2 e-tron 52 kWh | 2026- | 50 420 100 11
A2 e-tron 61 kWh | 2026- | 58 515 105 11
A2 e-tron 84 kWh | 2026- | 79 646 183 11
A6 e-tron 83 kWh | 2024- | 75.8 592 225 11
A6 e-tron 100 kWh | 2024- | 94.9 700 270 11
S6 e-tron | 2024- | 94.9 656 270 11
Q4 e-tron 35 | 2021-2023 | 52 341 110 7.4
Q4 e-tron 40 | 2021- | 77 520 135 11
Q4 e-tron 45 | 2023- | 77 549 175 11
Q4 e-tron 50 quattro | 2021-2023 | 77 488 135 11
Q4 e-tron quattro | 2023- | 77 524 175 11
Q6 e-tron 83 kWh | 2024- | 75.8 533 225 11
Q6 e-tron 100 kWh | 2024- | 94.9 641 260 11
Q6 e-tron quattro | 2024- | 94.9 636 270 11
SQ6 e-tron | 2024- | 94.9 607 270 11
Q8 e-tron 50 | 2023-2025 | 89 491 150 11
Q8 e-tron 55 | 2023-2025 | 106 582 170 11
e-tron 50 quattro | 2019-2022 | 64.7 341 120 11
e-tron 55 quattro | 2018-2022 | 86.5 441 150 11
e-tron GT quattro | 2021-2024 | 83.7 488 270 11
e-tron GT quattro | 2025- | 97 622 320 11
RS e-tron GT | 2021-2024 | 83.7 472 270 11
RS e-tron GT | 2025- | 97 592 320 11

BMW
i3 60 Ah | 2013-2017 | 18.8 190 50 7.4 nedc
i3 94 Ah | 2016-2018 | 27.2 235 50 11
i3 120 Ah | 2018-2022 | 37.9 307 49 11
i3s 120 Ah | 2018-2022 | 37.9 283 49 11
i4 eDrive35 | 2022- | 67.1 492 180 11
i4 eDrive40 | 2021- | 81.3 598 207 11
i4 xDrive40 | 2023- | 81.3 557 207 11
i4 M50 | 2021- | 81.3 521 207 11
i5 eDrive40 | 2023- | 81.2 582 205 11
i5 xDrive40 | 2024- | 81.2 535 205 11
i5 M60 | 2023- | 81.2 512 205 11
i7 eDrive50 | 2023- | 101.7 611 195 11
i7 xDrive60 | 2022- | 101.7 625 195 11
i7 M70 | 2023- | 101.7 560 195 11
iX xDrive40 | 2021-2025 | 71 425 150 11
iX xDrive45 | 2025- | 94.8 602 175 11
iX xDrive50 | 2021-2025 | 105.2 630 195 11
iX xDrive60 | 2025- | 109.1 701 195 11
iX M60 | 2022-2025 | 105.2 561 195 11
iX M70 | 2025- | 108.9 600 195 11
iX1 eDrive20 | 2023- | 64.7 514 130 11
iX1 xDrive30 | 2022- | 64.7 438 130 11
iX2 eDrive20 | 2024- | 64.7 478 130 11
iX2 xDrive30 | 2023- | 64.7 449 130 11
iX3 | 2021-2025 | 74 461 155 11
iX3 40 | 2026- | 82.6 628 300 11
iX3 50 xDrive | 2026- | 108.7 805 400 11

BYD*
- Seal, Tang, Dolphin Comfort, Dolphin Premium
Atto 2 45 kWh | 2025- | 45.1 312 65 11
Atto 2 65 kWh | 2025- | 64.8 420 155 11
Atto 3 | 2022-2024 | 60.5 420 88 11
Atto 3 | 2025- | 60.5 420 110 11
Atto 3 Evo | 2026- | 74.8 510 220 11
Dolphin 60 kWh | 2023- | 60.4 427 88 11
Dolphin Surf 30 kWh | 2025- | 30 220 65 7
Dolphin Surf 43 kWh | 2025- | 43.2 322 85 11
Seal RWD | 2023- | 82.5 570 150 11
Seal AWD | 2023- | 82.5 520 150 11
Seal U 72 kWh | 2023- | 71.8 420 115 11
Seal U 87 kWh | 2023- | 87 500 140 11
Sealion 7 82 kWh | 2024- | 82.5 482 150 11
Sealion 7 91 kWh | 2024- | 91.3 502 230 11
Tang EV | 2024- | 108.8 530 170 11

Chery*
- Omoda E5
Omoda E5 | 2024- | 58 430 80 9.9

Citroën
Ami | 2020- | 5.4 75 0 3.6 ac
ë-C3 30 kWh | 2025- | 29.3 212 30 7.4
ë-C3 44 kWh | 2024- | 43.8 326 100 7.4
ë-C3 Aircross 44 kWh | 2025- | 43.8 307 100 7.4
ë-C3 Aircross 54 kWh | 2025- | 52.8 400 100 7.4
ë-C4 50 kWh | 2020- | 46.3 357 100 7.4
ë-C4 54 kWh | 2023- | 50.8 420 100 11
ë-C4 X 50 kWh | 2023- | 46.3 360 100 11
ë-C4 X 54 kWh | 2024- | 50.8 427 100 11
ë-C5 Aircross 73 kWh | 2025- | 73.7 520 160 11
ë-C5 Aircross 97 kWh | 2025- | 96.9 680 160 11
ë-Berlingo | 2021-2023 | 46.3 280 100 7.4
ë-Berlingo | 2024- | 46.3 320 100 11
ë-Spacetourer 50 kWh | 2020- | 46.3 230 100 11
ë-Spacetourer 75 kWh | 2020- | 68 330 100 11

Cupra
Born 58 kWh | 2021- | 58 427 120 11
Born 77 kWh | 2022- | 77 550 170 11
Born VZ | 2024- | 79 594 185 11
Raval 37 kWh | 2026- | 37 328 88 11
Raval 52 kWh | 2026- | 52 446 105 11
Tavascan | 2024- | 77 569 135 11
Tavascan VZ | 2024- | 77 512 135 11

DS Automobiles
DS 3 E-Tense | 2019-2022 | 46.3 341 100 7.4
DS 3 E-Tense | 2023- | 50.8 402 100 11
N°4 E-Tense | 2025- | 58.3 450 120 11
N°8 74 kWh | 2025- | 73.7 550 160 11
N°8 97 kWh | 2025- | 97.2 750 160 11

Dacia
Spring | 2021-2025 | 25 230 30 6.6
Spring | 2026- | 24.3 225 40 6.6

Fiat
500e 24 kWh | 2020- | 21.3 190 50 11
500e 42 kWh | 2020- | 37.3 331 85 11
600e | 2023- | 50.8 409 100 11
Grande Panda | 2025- | 43.8 320 100 7.4
Topolino | 2023- | 5.4 75 0 2.3 ac

Ford*
- Capri, Explorer, Mustang Mach-E, Puma
Capri Standard Range | 2025- | 52 393 110 11
Capri Extended Range RWD | 2024- | 77 627 135 11
Capri Extended Range AWD | 2024- | 79 592 185 11
Explorer Standard Range | 2025- | 52 378 110 11
Explorer Extended Range RWD | 2024- | 77 602 135 11
Explorer Extended Range AWD | 2024- | 79 566 185 11
Mustang Mach-E Standard Range RWD | 2021- | 70 440 115 11
Mustang Mach-E Standard Range AWD | 2021- | 70 400 115 11
Mustang Mach-E Extended Range RWD | 2021- | 91 610 150 11
Mustang Mach-E Extended Range AWD | 2021- | 91 540 150 11
Mustang Mach-E GT | 2021- | 91 500 150 11
Puma Gen-E | 2024- | 43 376 100 11

GWM*
- ORA 03
ORA 03 48 kWh | 2022- | 45.4 310 64 11
ORA 03 63 kWh | 2022- | 59.3 420 67 11

Honda*
e | 2020-2023 | 28.5 222 56 6.6
e:Ny1 | 2023- | 61.9 412 78 11

Hyundai
Casper Electric | 2024- | 46 370 85 11
Inster 42 kWh | 2024- | 39 327 73 11
Inster 49 kWh | 2024- | 46 370 85 11
IONIQ Electric 28 kWh | 2016-2019 | 28 204 69 6.6
IONIQ Electric 38 kWh | 2019-2022 | 38.3 311 44 7.2
IONIQ 3 42 kWh | 2026- | 40 335 80 11
IONIQ 3 61 kWh | 2026- | 58 490 115 11
IONIQ 5 | 2021-2022 | 70 481 220 11
IONIQ 5 | 2023-2023 | 74 507 233 11
IONIQ 5 | 2024- | 80 570 260 11
IONIQ 5 AWD | 2021-2022 | 70 460 220 11
IONIQ 5 AWD | 2023-2023 | 74 481 233 11
IONIQ 5 AWD | 2024- | 80 546 260 11
IONIQ 5 N | 2024- | 80 448 260 11
IONIQ 5 Standard Range | 2021-2023 | 54 384 175 11
IONIQ 5 Standard Range | 2024- | 60 440 195 11
IONIQ 6 Long Range | 2022-2025 | 74 614 233 11
IONIQ 6 Long Range | 2026- | 80 680 260 11
IONIQ 6 AWD | 2022- | 74 583 233 11
IONIQ 6 N | 2025- | 80 487 260 11
IONIQ 6 Standard Range | 2022-2025 | 50 429 175 11
IONIQ 6 Standard Range | 2026- | 60 521 195 11
IONIQ 9 Long Range | 2025- | 106 620 233 11
IONIQ 9 Long Range AWD | 2025- | 106 606 233 11
Kona Electric Standard Range | 2018-2022 | 39.2 305 50 7.2
Kona Electric Standard Range | 2023- | 48.4 377 75 11
Kona Electric Long Range | 2018-2022 | 64 484 77 7.2
Kona Electric Long Range | 2023- | 65.4 514 105 11

Jaguar
I-PACE | 2018-2024 | 84.7 470 104 11

Jeep
Avenger Electric | 2023- | 50.8 400 100 11
Compass Electric | 2025- | 73.7 500 160 11

KGM (SsangYong)
Torres EVX | 2023- | 72 462 120 11

Kia
EV2 42 kWh | 2026- | 40 317 80 11
EV2 61 kWh | 2026- | 58 448 115 11
EV3 58 kWh | 2024- | 55 436 100 11
EV3 81 kWh | 2024- | 78 605 135 11
EV4 58 kWh | 2025- | 55 440 100 11
EV4 81 kWh | 2025- | 78 633 135 11
EV5 81 kWh | 2025- | 78 530 150 11
EV5 81 kWh AWD | 2025- | 78 480 150 11
EV6 58 kWh | 2021-2023 | 54 394 180 11
EV6 63 kWh | 2024- | 60 428 195 11
EV6 77 kWh | 2021-2023 | 74 528 233 11
EV6 77 kWh AWD | 2021-2023 | 74 506 233 11
EV6 84 kWh | 2024- | 80 582 263 11
EV6 84 kWh AWD | 2024- | 80 546 263 11
EV6 GT | 2022-2023 | 74 424 233 11
EV6 GT | 2024- | 80 450 263 11
EV9 | 2023- | 96 563 210 11
EV9 AWD | 2023- | 96 512 210 11
Niro EV | 2022- | 64.8 460 94 11
e-Niro 39 kWh | 2018-2022 | 39.2 289 50 7.2
e-Niro 64 kWh | 2018-2022 | 64 455 77 7.2
e-Soul 39 kWh | 2019-2024 | 39.2 276 50 7.2
e-Soul 64 kWh | 2019-2024 | 64 452 77 7.2
PV5 Passenger 71 kWh | 2025- | 67 412 150 11

Lancia
Ypsilon Elettrica | 2024- | 48.1 403 100 11

Leapmotor*
- B10, C10, T03
B10 56 kWh | 2025- | 55 361 140 11
B10 67 kWh | 2025- | 65 434 168 11
C10 | 2024- | 69.9 424 84 6.6
C10 ProMax | 2025- | 81.9 510 180 11
T03 | 2024- | 36 265 45 6.6

Lexus*
- ES, UX
ES 350e | 2025- | 72 581 150 11
ES 500e | 2025- | 71 529 150 11
RZ 300e | 2023-2025 | 64 479 150 11
UX 300e | 2020-2022 | 50 315 50 6.6 chademo
UX 300e | 2023- | 64 450 50 6.6 chademo

Lynk & Co
02 | 2025- | 66 445 150 11

MG Motor
Cyberster | 2024- | 74.4 507 144 11
Cyberster GT | 2024- | 74.4 444 144 11
Marvel R | 2021-2024 | 65 402 92 11
MG4 51 kWh | 2022- | 50.8 350 88 6.6
MG4 64 kWh | 2022- | 61.7 450 140 11
MG4 77 kWh | 2023- | 74.4 520 144 11
MG4 XPower | 2023- | 61.7 385 140 11
MG5 50 kWh | 2021-2025 | 46 320 87 6.6
MG5 61 kWh | 2021-2025 | 57.4 400 87 11
S5 49 kWh | 2025- | 47.1 340 120 6.6
S5 64 kWh | 2025- | 62.1 480 139 11
S6 | 2025- | 74.3 530 144 11
ZS EV 44 kWh | 2019-2021 | 42.5 263 76 6.6
ZS EV 51 kWh | 2021-2025 | 49 320 76 6.6
ZS EV 72 kWh | 2021-2025 | 68.3 440 92 11

Mazda
6e 69 kWh | 2025- | 66 479 165 11
6e 80 kWh | 2025- | 77 552 90 11
CX-6e | 2026- | 77 484 195 11
MX-30 | 2020-2025 | 30 200 50 6.6

Mercedes-Benz
CLA 200 | 2025- | 58 542 200 11
CLA 250+ | 2025- | 85 792 320 11
CLA 350 4MATIC | 2025- | 85 770 320 11
EQA 250 | 2021- | 66.5 493 100 11
EQA 250+ | 2023- | 70.5 560 100 11
EQA 4MATIC | 2021- | 66.5 437 100 11
EQB 250+ | 2022- | 70.5 535 100 11
EQB 4MATIC | 2021- | 66.5 423 100 11
EQC 400 | 2019-2023 | 80 437 112 11
EQE 300 | 2022- | 89 626 170 11
EQE 350+ | 2022- | 90.6 654 170 11
EQE 4MATIC | 2022- | 90.6 592 170 11
EQE SUV 350+ | 2023- | 90.6 611 170 11
EQE SUV 4MATIC | 2023- | 90.6 551 170 11
EQS 450+ | 2021-2023 | 107.8 780 200 11
EQS 450+ | 2024- | 118 822 200 11
EQS 4MATIC | 2021- | 107.8 676 200 11
EQS SUV | 2022- | 108.4 615 200 11
EQT 200 | 2022- | 45 282 80 11
EQV 300 | 2020- | 90 363 110 11
G 580 EQ | 2024- | 116 473 200 11
GLB 250+ | 2025- | 85 632 320 11
GLB 350 4MATIC | 2025- | 85 616 320 11
GLC 400 4MATIC | 2026- | 94 713 330 11

Mini
Aceman E | 2024- | 38.5 309 75 11
Aceman SE | 2024- | 49.2 405 95 11
Cooper E | 2024- | 36.6 305 75 11
Cooper JCW Electric | 2025- | 49.2 371 95 11
Cooper SE | 2020-2023 | 28.9 233 49 11
Cooper SE | 2024- | 49.2 402 95 11
Countryman E | 2024- | 64.7 462 130 11
Countryman SE ALL4 | 2024- | 64.7 432 130 11

Mitsubishi
Eclipse Cross EV | 2025- | 87 600 150 11
eK X EV | 2022- | 20 180 30 2.9

Nissan
Ariya 63 kWh | 2022- | 63 403 130 7.4
Ariya 87 kWh | 2022- | 87 533 130 22
Ariya 87 kWh e-4ORCE | 2022- | 87 515 130 22
LEAF 24 kWh | 2011-2016 | 22 199 50 3.6 nedc chademo
LEAF 30 kWh | 2016-2017 | 28 250 50 6.6 nedc chademo
LEAF 40 kWh | 2018-2024 | 39 270 46 6.6 chademo
LEAF e+ 62 kWh | 2019-2024 | 59 385 75 6.6 chademo
LEAF 52 kWh | 2026- | 52.9 440 105 11
LEAF 75 kWh | 2026- | 75.1 622 150 11
Micra 40 kWh | 2025- | 40 317 80 11
Micra 52 kWh | 2025- | 52 415 100 11
Sakura | 2022- | 20 180 30 2.9

Opel
Ampera-e | 2017-2020 | 58 423 50 7.4
Astra Electric | 2023- | 50.8 419 100 11
Combo Electric | 2021- | 46.3 320 100 11
Corsa-e 50 kWh | 2020-2023 | 46.3 362 100 7.4
Corsa Electric 50 kWh | 2023- | 46.3 357 100 7.4
Corsa Electric 51 kWh | 2023-2025 | 48.1 405 100 11
Corsa Electric 54 kWh | 2025- | 50.8 429 100 11
Frontera Electric 44 kWh | 2024- | 43.8 305 100 11
Frontera Electric 54 kWh | 2025- | 52.8 409 100 11
Grandland Electric 73 kWh | 2024- | 73 523 160 11
Grandland Electric 82 kWh | 2024-2025 | 82.2 583 160 11
Grandland Electric 97 kWh | 2025- | 96.9 694 160 11
Mokka-e 50 kWh | 2021-2023 | 46.3 338 100 11
Mokka Electric 54 kWh | 2023- | 50.8 403 100 11
Rocks Electric | 2021- | 5.4 75 0 1.8 ac
Zafira Electric 50 kWh | 2021- | 46.3 230 100 11
Zafira Electric 75 kWh | 2021- | 68 330 100 11

Peugeot
e-2008 50 kWh | 2020- | 46.3 345 100 7.4
e-2008 54 kWh | 2023- | 50.8 406 100 11
e-208 50 kWh | 2019- | 46.3 362 100 7.4
e-208 51 kWh | 2023-2025 | 48.1 410 100 11
e-208 54 kWh | 2025- | 50.8 432 100 11
e-3008 73 kWh | 2024- | 73 527 160 11
e-3008 97 kWh | 2024- | 96.9 701 160 11
e-308 | 2023- | 50.8 419 100 11
e-408 | 2024- | 58 453 120 11
e-5008 73 kWh | 2024- | 73 502 160 11
e-5008 97 kWh | 2024- | 96.9 668 160 11
e-Rifter | 2021- | 46.3 320 100 11
e-Traveller 50 kWh | 2020- | 46.3 230 100 11
e-Traveller 75 kWh | 2020- | 68 330 100 11

Polestar
Polestar 2 Standard Range Single Motor | 2021-2022 | 61 440 116 11
Polestar 2 Standard Range Single Motor | 2023- | 67 554 180 11
Polestar 2 Long Range Single Motor | 2021-2022 | 75 542 150 11
Polestar 2 Long Range Single Motor | 2023- | 79 659 205 11
Polestar 2 Long Range Dual Motor | 2020-2022 | 75 482 150 11
Polestar 2 Long Range Dual Motor | 2023- | 79 596 205 11
Polestar 3 Long Range Single Motor | 2025- | 107 706 250 11
Polestar 3 Long Range Dual Motor | 2024- | 107 636 250 11
Polestar 4 Long Range Single Motor | 2024- | 94 620 200 11
Polestar 4 Long Range Dual Motor | 2024- | 94 590 200 11
Polestar 5 Dual Motor | 2026- | 106 678 350 11

Porsche
Cayenne Electric | 2026- | 108.7 643 390 11
Cayenne Turbo Electric | 2026- | 108.7 617 390 11
Macan | 2024- | 95 641 270 11
Macan 4 | 2024- | 95 613 270 11
Macan 4S | 2024- | 95 606 270 11
Macan Turbo | 2024- | 95 591 270 11
Taycan | 2021-2023 | 71 431 225 11
Taycan | 2024- | 82.3 590 270 11
Taycan Performance Battery Plus | 2021-2023 | 83.7 503 262 11
Taycan Performance Battery Plus | 2024- | 97 678 320 11
Taycan 4S | 2019-2023 | 83.7 463 262 11
Taycan 4S | 2024- | 97 642 320 11
Taycan Turbo | 2019-2023 | 83.7 450 262 11
Taycan Turbo | 2024- | 97 630 320 11
Taycan Turbo S | 2019-2023 | 83.7 440 262 11
Taycan Turbo S | 2024- | 97 630 320 11
Taycan Turbo GT | 2024- | 97 555 320 11

Renault
4 E-Tech 40 kWh | 2025- | 40 308 80 11
4 E-Tech 52 kWh | 2025- | 52 409 100 11
5 E-Tech 40 kWh | 2024- | 40 312 80 11
5 E-Tech 52 kWh | 2024- | 52 416 100 11
Kangoo E-Tech | 2022- | 45 285 80 11
Megane E-Tech 40 kWh | 2022- | 40 300 85 22
Megane E-Tech 60 kWh | 2022- | 60 470 130 22
Scenic E-Tech 60 kWh | 2024- | 60 430 130 11
Scenic E-Tech 87 kWh | 2024- | 87 625 150 22
Twingo Electric | 2020-2024 | 22 190 0 22 ac
Twingo E-Tech | 2026- | 27.5 263 50 6.6
Zoe 22 kWh | 2012-2016 | 22 210 0 22 nedc ac
Zoe Z.E. 40 | 2016-2019 | 41 316 0 22 ac
Zoe Z.E. 50 | 2019-2024 | 52 395 0 22 ac
Zoe Z.E. 50 (CCS) | 2019-2024 | 52 395 46 22

Seat
Mii electric | 2019-2023 | 32.3 258 0 7.2 ac
Mii electric (CCS) | 2019-2023 | 32.3 258 37 7.2

Škoda
Citigo e iV | 2019-2021 | 32.3 260 0 7.2 ac
Citigo e iV (CCS) | 2019-2021 | 32.3 260 37 7.2
Elroq 50 | 2025- | 52 375 145 11
Elroq 60 | 2025- | 59 428 165 11
Elroq 85 | 2024- | 77 581 135 11
Elroq RS | 2025- | 79 550 185 11
Enyaq iV 50 | 2021-2022 | 52 361 100 11
Enyaq iV 60 | 2020-2024 | 58 412 120 11
Enyaq iV 80 | 2020-2023 | 77 544 135 11
Enyaq iV 80x | 2021-2023 | 77 520 135 11
Enyaq iV RS | 2022-2023 | 77 510 135 11
Enyaq 60 | 2025- | 59 439 165 11
Enyaq 85 | 2024- | 77 582 175 11
Enyaq 85x | 2024- | 77 547 175 11
Enyaq RS | 2024- | 79 560 185 11
Enyaq Coupé iV 80 | 2022-2023 | 77 552 135 11
Enyaq Coupé iV RS | 2022-2023 | 77 520 135 11
Enyaq Coupé 85 | 2024- | 77 597 175 11
Enyaq Coupé 85x | 2024- | 77 547 175 11
Epiq 40 | 2026- | 37.5 315 90 11
Epiq 55 | 2026- | 51.7 441 105 11
Peaq 60 | 2026- | 59 449 160 11
Peaq 90 | 2026- | 86 628 200 11

Skywell
ET5 86 kWh | 2023- | 86 489 60 6.6

Smart
#1 47 kWh | 2024- | 47 310 130 7.4
#1 62 kWh | 2022- | 62 440 150 22
#1 Brabus | 2022- | 62 400 150 22
#3 47 kWh | 2024- | 47 325 130 7.4
#3 62 kWh | 2023- | 62 455 150 22
#3 Brabus | 2023- | 62 415 150 22
#5 74 kWh | 2025- | 74.4 465 150 11
#5 94 kWh | 2025- | 94 590 400 22
EQ forfour | 2017-2021 | 16.7 140 0 4.6 ac
EQ fortwo | 2017-2024 | 16.7 135 0 4.6 ac
EQ fortwo (22 kW) | 2017-2024 | 16.7 135 0 22 ac

Subaru
Solterra | 2022- | 64 466 150 6.6
Uncharted 58 kWh | 2026- | 54 451 150 11
Uncharted 77 kWh | 2026- | 72 592 150 11

Suzuki
e Vitara 49 kWh | 2025- | 47.8 344 53 11
e Vitara 61 kWh | 2025- | 59.8 426 67 11

Tesla*
- Model Y Standard
Model 3 Rear-Wheel Drive | 2019-2020 | 50 409 170 11
Model 3 Rear-Wheel Drive | 2021-2023 | 57.5 491 170 11
Model 3 Rear-Wheel Drive | 2024- | 57.5 554 170 11
Model 3 Long Range | 2019-2020 | 72.5 560 200 11
Model 3 Long Range | 2021-2023 | 75 602 250 11
Model 3 Long Range | 2024- | 75 678 250 11
Model 3 Long Range RWD | 2024- | 75 702 250 11
Model 3 Performance | 2019-2023 | 75 547 250 11
Model 3 Performance | 2024- | 79 528 250 11
Model S Long Range | 2019-2020 | 95 610 200 11
Model S Long Range | 2021- | 95 634 250 11
Model S Plaid | 2021- | 95 600 250 11
Model X Long Range | 2019-2020 | 95 507 200 11
Model X Long Range | 2021- | 95 560 250 11
Model X Plaid | 2021- | 95 543 250 11
Model Y Rear-Wheel Drive | 2022-2024 | 57 455 170 11
Model Y Rear-Wheel Drive | 2025-2025 | 60 500 175 11
Model Y Rear-Wheel Drive | 2026- | 60 534 175 11
Model Y Long Range | 2021-2024 | 75 533 250 11
Model Y Long Range | 2025- | 79 586 250 11
Model Y Long Range RWD | 2024-2024 | 75 600 250 11
Model Y Long Range RWD | 2025- | 75 622 250 11
Model Y Performance | 2022-2024 | 75 514 250 11
Model Y Performance | 2025- | 79 580 250 11

Togg*
- T10
T10X Standard Range | 2023- | 52.4 314 180 11
T10X Long Range | 2023- | 88.5 523 180 11
T10F Standard Range | 2025- | 52.4 335 180 11
T10F Long Range | 2025- | 88.5 623 180 11

Toyota*
- bZ4X, C-HR+, Urban Cruiser
bZ4X | 2022-2025 | 64 504 150 11
bZ4X AWD | 2022-2025 | 64 461 150 11
bZ4X 58 kWh | 2025- | 54 444 150 11
bZ4X 73 kWh | 2025- | 69 569 150 11
bZ4X 73 kWh AWD | 2025- | 69 516 150 11
C-HR+ 58 kWh | 2025- | 54 458 150 11
C-HR+ 77 kWh | 2025- | 72 607 150 11
Urban Cruiser 49 kWh | 2025- | 47.8 344 53 11
Urban Cruiser 61 kWh | 2025- | 59.8 426 67 11

Volkswagen
e-Golf 24 kWh | 2014-2016 | 21 190 40 3.6 nedc
e-Golf 36 kWh | 2017-2020 | 32 231 40 7.2
e-up! 19 kWh | 2013-2019 | 16 160 40 3.6 nedc
e-up! 32 kWh | 2019-2023 | 32.3 258 0 7.2 ac
e-up! 32 kWh (CCS) | 2019-2023 | 32.3 258 37 7.2
ID.3 Pure | 2021-2022 | 45 351 110 7.2
ID.3 Pure | 2024- | 52 388 145 11
ID.3 PRO | 2020-2022 | 58 426 120 11
ID.3 PRO | 2023- | 58 434 165 11
ID.3 PRO S | 2020-2022 | 77 549 135 11
ID.3 PRO S | 2023- | 77 559 175 11
ID.3 GTX | 2024- | 79 604 185 11
ID.3 Neo 50 kWh | 2026- | 50 416 100 11
ID.3 Neo 58 kWh | 2026- | 58 492 105 11
ID.3 Neo 79 kWh | 2026- | 79 629 183 11
ID.4 Pure | 2021- | 52 364 110 11
ID.4 PRO | 2021-2022 | 77 520 135 11
ID.4 PRO | 2023- | 77 554 175 11
ID.4 PRO 4MOTION | 2022- | 77 532 175 11
ID.4 GTX | 2021-2023 | 77 480 135 11
ID.4 GTX | 2024- | 79 533 185 11
ID.5 PRO | 2022- | 77 556 175 11
ID.5 GTX | 2022-2023 | 77 490 135 11
ID.5 GTX | 2024- | 79 549 185 11
ID.7 PRO | 2023- | 77 621 175 11
ID.7 PRO S | 2024- | 86 709 200 11
ID.7 GTX | 2024- | 86 595 200 11
ID.7 Tourer Pro | 2024- | 77 606 175 11
ID.7 Tourer Pro S | 2024- | 86 690 200 11
ID.7 Tourer GTX | 2024- | 86 584 200 11
ID. Buzz PRO | 2022-2024 | 77 423 170 11
ID. Buzz PRO | 2025- | 79 461 185 11
ID. Buzz LWB | 2024- | 86 487 200 11
ID. Cross 37 kWh | 2026- | 37 316 90 11
ID. Cross 52 kWh | 2026- | 52 436 105 11
ID. Polo 37 kWh | 2026- | 37 331 88 11
ID. Polo 52 kWh | 2026- | 52 454 105 11

Volvo
C40 Recharge Single Motor | 2022-2023 | 67 476 180 11
C40 Recharge Twin Motor | 2021-2022 | 75 451 150 11
C40 Recharge Twin Motor | 2023-2023 | 79 507 200 11
XC40 Recharge Single Motor | 2022-2023 | 67 460 180 11
XC40 Recharge Twin Motor | 2020-2022 | 75 438 150 11
XC40 Recharge Twin Motor | 2023-2023 | 79 500 200 11
EC40 Single Motor | 2024- | 67 488 180 11
EC40 Single Motor Extended Range | 2024- | 79 584 205 11
EC40 Twin Motor | 2024- | 79 554 205 11
ES90 Single Motor | 2025- | 88 650 300 11
ES90 Twin Motor | 2025- | 102 700 350 11
EX30 Single Motor | 2024- | 49 344 134 11
EX30 Single Motor Extended Range | 2024- | 65 476 153 11
EX30 Performance | 2024- | 65 450 153 11
EX40 Single Motor | 2024- | 67 480 180 11
EX40 Single Motor Extended Range | 2024- | 79 576 205 11
EX40 Twin Motor | 2024- | 79 540 205 11
EX60 P6 | 2026- | 80 620 300 11
EX60 P10 AWD | 2026- | 91 660 370 11
EX60 P12 AWD | 2026- | 112 810 370 11
EX90 Single Motor | 2025- | 100 624 250 11
EX90 Twin Motor | 2024- | 107 632 250 11

XPeng*
- G6, G9
G6 Standard Range | 2024- | 67.8 455 382 11
G6 Long Range | 2024- | 80 525 451 11
G6 AWD Performance | 2024- | 80 510 451 11
G9 Standard Range | 2023- | 78.2 502 445 11
G9 Long Range | 2023- | 92.2 585 525 11
G9 AWD Performance | 2023- | 92.2 540 525 11
'''

def load(p):
    try: return json.load(open(p, encoding='utf-8'))
    except Exception: return {}
def merge(a, b):
    r = copy.deepcopy(a)
    for k, v in b.items():
        r[k] = merge(r[k], v) if isinstance(v, dict) and isinstance(r.get(k), dict) else copy.deepcopy(v)
    return r
def dataset(src):
    cars = {}
    for make in sorted(os.listdir(src)):
        mdir = os.path.join(src, make)
        if not os.path.isdir(mdir): continue
        for model in sorted(os.listdir(mdir)):
            d = os.path.join(mdir, model)
            if not os.path.isdir(d): continue
            base = load(os.path.join(d, 'base.json'))
            years = sorted(y for y in os.listdir(d) if y.isdigit())
            for year in years:
                ydir = os.path.join(d, year)
                ybase = load(os.path.join(ydir, model + '.json'))
                for f in sorted(glob.glob(os.path.join(ydir, '*.json'))):
                    v = merge(merge(base, ybase), load(f))
                    bat = v.get('battery') or {}
                    kwh = bat.get('pack_capacity_kwh_net') or bat.get('pack_capacity_kwh_gross')
                    rated = (v.get('range') or {}).get('rated') or []
                    byc = {r.get('cycle'): r.get('range_km') for r in rated if r.get('range_km')}
                    cyc = next((c for c in ('wltp', 'epa', 'cltc', 'nedc') if c in byc), None)
                    if not kwh or not cyc: continue
                    if kwh / byc[cyc] * 100 < 6: continue  # under 6 kWh/100 km is a range-extender total, not electric range
                    mk = (v.get('make') or {}).get('name'); mo = (v.get('model') or {}).get('name')
                    if not mk or not mo: continue
                    trim = (v.get('trim') or {}).get('name') or (v.get('variant') or {}).get('name') or ''
                    ch = v.get('charging') or {}
                    dc = (ch.get('dc') or {}).get('max_power_kw') or 0; ac = (ch.get('ac') or {}).get('max_power_kw') or 0
                    name = mo if not trim or trim.lower() in ('base', 'standard') else mo + ' ' + trim
                    cars.setdefault(mk, {}).setdefault(name, {})[year] = [round(float(kwh), 1), int(round(byc[cyc])), cyc, int(round(dc)), round(float(ac), 1)]
    return cars
def once(name):  # "Cooper SE SE" and "iX3 iX3" say the trim twice
    w = name.split(' ')
    return ' '.join(w[:-1]) if len(w) > 1 and w[-1] == w[-2] else name

if os.path.isfile(src): cars = {m[0]: {c[0]: c[6] for c in m[1]} for m in load(src)['makes']}
else: cars = dataset(src)
cars = {mk: {once(n): ys for n, ys in ms.items()} for mk, ms in cars.items()}

sold = {}  # (make, car): the first and the last year it was sold, 0 for one still on sale
def own(text):
    now = datetime.date.today().year; mk = None
    for ln in text.split('\n'):
        ln = ln.strip()
        if not ln: mk = None; continue
        if mk is None:
            mk = ln.rstrip('*')
            if ln.endswith('*'): cars.setdefault(mk, {})
            else: cars[mk] = {}
            continue
        if ln.startswith('- '):
            off = tuple(p.strip() for p in ln[2:].split(','))
            cars[mk] = {n: ys for n, ys in cars[mk].items() if not n.startswith(off)}; continue
        name, yrs, spec = [p.strip() for p in ln.split('|')]
        y1, y2 = yrs.split('-'); s = spec.split()
        val = [float(s[0]), int(s[1]), 'nedc' if 'nedc' in s else 'wltp', int(s[2]), float(s[3])]
        if 'ac' in s: val.append(1)
        elif 'chademo' in s: val.append(2)
        ys = cars[mk].setdefault(name, {})
        if (mk, name) not in sold: ys.clear()  # its first line here: what the data set says about it goes
        for y in range(int(y1), max(int(y1), int(y2) if y2 else now) + 1): ys[str(y)] = val
        first = sold.get((mk, name), [int(y1)])[0]
        sold[(mk, name)] = [first, int(y2) if y2 else 0]
own(OWN)
# In the United Kingdom an Opel is a Vauxhall
cars['Vauxhall'] = {n: ys for n, ys in cars['Opel'].items() if n != 'Ampera-e'}
sold.update({('Vauxhall', n): sold[('Opel', n)] for n in cars['Vauxhall']})

def order(t):  # by letters without accents and by numbers as numbers: Skoda between Seat and Smart, 83 kWh before 100 kWh
    t = ''.join(c for c in unicodedata.normalize('NFD', t) if not unicodedata.combining(c)).lower()
    return [(0, int(p), '') if p.isdigit() else (1, 0, p) for p in re.findall(r'\d+|\D+', t)]
# Each car: [name, newest year's kWh, range, cycle, DC kW, AC kW, {year: [kWh, range, cycle, DC kW, AC kW, 1: no DC, 2: CHAdeMO]}, [first, last year sold]]
def entry(mk, n, ys):
    e = [n] + ys[max(ys)][:5] + [dict(sorted(ys.items()))]
    return e + [sold[(mk, n)]] if (mk, n) in sold else e
res = {'source': "OpenEV Data (CDLA-Permissive-2.0) and the makers' published figures",
       'makes': [[mk, [entry(mk, n, ms[n]) for n in sorted(ms, key=order)]] for mk, ms in sorted(cars.items(), key=lambda m: order(m[0])) if ms]}
json.dump(res, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(res['makes']), 'makes', sum(len(m[1]) for m in res['makes']), 'cars', os.path.getsize(out), 'bytes')
for mk in ('Tesla', 'BMW', 'Togg', 'Renault', 'Kia', 'Opel'):
    for m in res['makes']:
        if m[0] == mk: print(mk, len(m[1]), m[1][:3])
