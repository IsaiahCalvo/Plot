# Mitel and Zoom (phones)

EDC is a Mitel Gold Partner (MiVoice Business, MiVoice Connect, 6900 series phones, Mitel Revolution mass notification) and a Zoom Up Silver Partner (Zoom Phone, Zoom Rooms). On a shop drawing, phones show up as a data outlet at a desk or a wall phone location. They have no low-voltage terminals beyond the network jack.

Researched 2026-09-30.

## Mitel 6900 series

| Model | What it is | Power | Ports | Wall mount |
|---|---|---|---|---|
| 6920 / 6920w | Desk IP phone, 3.5 in color screen | PoE, Class 3 (w model: 2.7 W, reseller data) | 2 × Gigabit Ethernet (PC pass-through) | Mitel 6800/6900 wall mount kit **50008299** (two-piece slide and lock) |
| 6930 / 6930w | Desk IP phone, 4.3 in color screen, Bluetooth, USB | PoE 802.3af/at, **Class 3**. Or AC adapter 48 V 0.54 A (sold apart) | 2 × 10/100/1000 Ethernet, USB 2.0 (500 mA), handset, analog and DHSG/EHS headset | Same kit 50008299 |
| 6940 / 6940w | Desk IP phone, 7 in touch screen | PoE Class 3 (w model: 3.7 W, reseller data) | 2 × Gigabit | Same kit |

Cable: Cat5/5e for 10/100; **Cat6 for best Gigabit performance** (Mitel 6930 install guide).

Dimensions: **not published** in the 6930 install guide. Mounting height for a wall phone: not given by Mitel. Use the ADA reach rule (operable parts 48 in max AFF), see `ada-and-heights.md`.

## Zoom

Zoom Phone runs on third-party certified handsets (for example Poly and Yealink) and on Algo and other SIP paging devices. EDC's pages name no handset brand. **Not researched.**

Sources: [Mitel 6930/6930w installation guide R2.3](https://www.mitel.com/sites/default/files/s3_imports/Devices%20and%20Accessories/IP%20Phones/6900%20Series/6900%20IP%20Phones/MiNet%202.3/en/Mitel_6930_6930w_IP_Phone_Installation_Guide_R2.3_GA.pdf), [Wall mount kit 50008299 (reseller)](https://shop.ntsdirect.com/product/50008299-Z/Mitel-6800-6900-Wall-Mount---50008299.html), [EDC VoIP page](https://easterndatacomm.com/solutions/voip-phone-systems/).
