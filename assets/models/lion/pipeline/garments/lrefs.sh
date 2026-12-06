export HF_HUB_DISABLE_XET=1
T="natural fabric folds and creases, plain white background, soft studio lighting, highly detailed, photorealistic"
python3 gen_i2i.py lhoodie px/lHoodie_F.png 0.66 70 "product photo of a heather grey cotton pullover hoodie sweatshirt, front view, hood, kangaroo pocket, two white drawstrings, ribbed cuffs and hem, $T" 3
python3 gen_i2i.py lhoodieb px/lHoodie_B.png 0.6 80 "product photo of a heather grey cotton pullover hoodie sweatshirt, back view, seen from behind, hood hanging on the back, ribbed cuffs and hem, $T" 2
python3 gen_i2i.py ljeans px/lJeans_F.png 0.62 90 "product photo of classic blue denim jeans, front view, zip fly, button, belt loops, front pockets, orange stitching, straight legs, $T" 3
python3 gen_i2i.py ljeansb px/lJeans_B.png 0.58 100 "product photo of classic blue denim jeans, back view, seen from behind, two back pockets, belt loops, orange stitching, straight legs, $T" 2
python3 gen_i2i.py lpants px/lPants_F.png 0.62 110 "product photo of black jogger track pants, front view, one white stripe down the outside of each leg, elastic waistband with white drawcord, ribbed ankle cuffs, $T" 3
python3 gen_i2i.py lpantsb px/lPants_B.png 0.58 120 "product photo of black jogger track pants, back view, seen from behind, one white stripe down the outside of each leg, elastic waistband, ribbed ankle cuffs, $T" 2
