export HF_HUB_DISABLE_XET=1
T="plain white background, soft studio lighting, highly detailed, photorealistic"
python3 gen_ref.py lsneaker 200 "product photo of one single white leather high-top sneaker with red accents and red heel tab, exact side view, profile, white rubber sole, white laces, whole shoe visible, centered, $T" 3
python3 gen_i2i.py ljeans2 px/lJeans_F.png 0.78 130 "product photo of faded blue denim jeans, front view, visible denim weave, zip fly with button, belt loops, front pockets with rivets, orange topstitching, whiskering and creases at the hips and knees, $T" 3
python3 gen_i2i.py lpantsb px/lPants_B.png 0.58 120 "product photo of black jogger track pants, back view, seen from behind, one white stripe down the outside of each leg, elastic waistband, ribbed ankle cuffs, natural fabric folds, $T" 1
