export type AnimalId =
  | 'pigs'
  | 'chicken'
  | 'turkey'
  | 'cow'
  | 'goat'
  | 'rabbit'
  | 'ducks'
  | 'catfish';

export interface StepOption {
  value: string;
  label: string;
  description?: string;
}

export interface TemplateStep {
  id: string;
  question: string;
  helperText?: string;
  type: 'choice' | 'number_input' | 'batch_size' | 'ingredients_mode';
  optional?: boolean;
  options?: StepOption[];
  getOptions?: (answers: Record<string, string>) => StepOption[];
  condition?: (answers: Record<string, string>) => boolean;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  presets?: number[];
  defaultValue?: string;
}

export interface AnimalTemplateConfig {
  id: AnimalId;
  name: string;
  shortLabel: string;
  subtitle: string;
  steps: TemplateStep[];
}

const SHARED_END_STEPS: TemplateStep[] = [
  {
    id: 'batch_kg',
    question: 'How much feed do you want to make?',
    helperText: 'Pick a standard bag batch or enter your own batch weight in kg.',
    type: 'batch_size',
  },
  {
    id: 'ingredients_mode',
    question: 'Which ingredients should we use?',
    helperText:
      'Leave off for automatic ingredient selection, or turn on to pick only what you have in stock.',
    type: 'ingredients_mode',
  },
];

export const ANIMAL_TEMPLATES: AnimalTemplateConfig[] = [
  {
    id: 'pigs',
    name: 'Pigs',
    shortLabel: 'Swine & Growers',
    subtitle: 'Breeding & fattening swine formulas',
    steps: [
      {
        id: 'purpose',
        question: 'What are you raising these pigs for?',
        helperText: 'Your goal sets the stage options and nutrient balance.',
        type: 'choice',
        options: [
          {
            value: 'fattening',
            label: 'Fattening',
            description: 'Raising pigs for fast lean weight gain and market sale.',
          },
          {
            value: 'breeding',
            label: 'Breeding',
            description: 'Piglets, replacements, pregnant/lactating sows, and boars.',
          },
        ],
      },
      {
        id: 'stage',
        question: 'Which growth or production stage are they in?',
        helperText: 'Nutrient targets follow standard swine nutrition guidelines.',
        type: 'choice',
        getOptions: (answers) => {
          if (answers.purpose === 'breeding') {
            return [
              {
                value: 'piglet',
                label: 'Piglet (Creep / Nursing)',
                description: 'High-protein, low-fibre starter feed for young piglets.',
              },
              {
                value: 'weaner',
                label: 'Weaner (8–20 kg)',
                description: 'Supports smooth gut transition after weaning.',
              },
              {
                value: 'gilt_boar_developer',
                label: 'Gilt / Boar Developer (20–100 kg)',
                description: 'Strong bone and frame growth for future breeding stock.',
              },
              {
                value: 'pregnant_sow',
                label: 'Pregnant Sow',
                description: 'Higher fibre with controlled energy during gestation.',
              },
              {
                value: 'lactating_sow',
                label: 'Lactating Sow',
                description: 'Nutrient-dense ration for milk production and litter health.',
              },
              {
                value: 'boar',
                label: 'Boar',
                description: 'Balanced maintenance and fertility support.',
              },
            ];
          }
          return [
            {
              value: 'piglet',
              label: 'Piglet (Creep / Nursing)',
              description: 'Highly digestible starter for nursing piglets.',
            },
            {
              value: 'weaner',
              label: 'Weaner (8–20 kg)',
              description: 'Builds early muscle and healthy digestion post-weaning.',
            },
            {
              value: 'grower',
              label: 'Grower (20–50 kg)',
              description: 'Rapid lean growth during active frame building.',
            },
            {
              value: 'finisher',
              label: 'Finisher (50–100+ kg)',
              description: 'Cost-effective energy ration to market weight.',
            },
          ];
        },
      },
      {
        id: 'number_of_pigs',
        question: 'How many pigs are you feeding?',
        helperText: 'Used to estimate daily herd feed intake and how long this batch lasts.',
        type: 'number_input',
        unit: 'pigs',
        min: 1,
        max: 10000,
        step: 1,
        presets: [5, 10, 25, 50, 100],
        defaultValue: '10',
      },
      {
        id: 'avg_body_weight_kg',
        question: 'What is their average body weight?',
        helperText: 'Enter the typical live weight per pig in kilograms (kg).',
        type: 'number_input',
        unit: 'kg',
        min: 1,
        max: 450,
        step: 1,
        presets: [6, 15, 35, 75, 140],
        defaultValue: '35',
      },
      ...SHARED_END_STEPS,
    ],
  },
  {
    id: 'chicken',
    name: 'Chicken',
    shortLabel: 'Eggs & Broilers',
    subtitle: 'Egg production & broiler meat rations',
    steps: [
      {
        id: 'purpose',
        question: 'What are you raising these chickens for?',
        helperText: 'Egg layers need extra calcium; meat broilers need higher early energy and protein.',
        type: 'choice',
        options: [
          {
            value: 'egg',
            label: 'Egg Production',
            description: 'Pullets and laying hens raised for steady daily eggs.',
          },
          {
            value: 'meat',
            label: 'Meat Production',
            description: 'Fast-growing broilers raised for market table weight.',
          },
        ],
      },
      {
        id: 'stage',
        question: 'Which growth or laying stage are your birds in?',
        helperText: 'Stage options follow your chosen chicken purpose.',
        type: 'choice',
        getOptions: (answers) => {
          if (answers.purpose === 'egg') {
            return [
              {
                value: 'chick',
                label: 'Chick (0–8 weeks)',
                description: 'Starter mash for early growth, immunity, and feathering.',
              },
              {
                value: 'grower',
                label: 'Grower (8–18 weeks)',
                description: 'Balanced frame development before point of lay.',
              },
              {
                value: 'pre_lay',
                label: 'Pre-lay (18–20 weeks)',
                description: 'Builds bone calcium reserves just before first egg.',
              },
              {
                value: 'layer',
                label: 'Layer (20+ weeks)',
                description: 'High calcium (limestone/oyster shell) for strong eggshells.',
              },
            ];
          }
          return [
            {
              value: 'broiler_starter',
              label: 'Broiler Starter (0–3 weeks)',
              description: 'High protein and amino acids for rapid early weight gain.',
            },
            {
              value: 'broiler_finisher',
              label: 'Broiler Finisher (4+ weeks)',
              description: 'High energy ration for fast market finish and good feed conversion.',
            },
          ];
        },
      },
      {
        id: 'number_of_birds',
        question: 'How many birds are you feeding?',
        helperText: 'Used to estimate daily flock feed intake and batch duration.',
        type: 'number_input',
        unit: 'birds',
        min: 1,
        max: 100000,
        step: 10,
        presets: [50, 100, 250, 500, 1000],
        defaultValue: '100',
      },
      {
        id: 'age_weeks',
        question: 'How old are your chickens right now?',
        helperText: 'Enter bird age in weeks.',
        type: 'number_input',
        unit: 'weeks',
        min: 1,
        max: 150,
        step: 1,
        presets: [2, 6, 12, 18, 28],
        defaultValue: '4',
      },
      ...SHARED_END_STEPS,
    ],
  },
  {
    id: 'turkey',
    name: 'Turkey',
    shortLabel: 'Poults & Toms',
    subtitle: 'High-protein meat & breeding rations',
    steps: [
      {
        id: 'purpose',
        question: 'What are you raising these turkeys for?',
        helperText: 'Turkeys need higher protein than chicks early on.',
        type: 'choice',
        options: [
          {
            value: 'meat',
            label: 'Meat',
            description: 'Fast lean muscle growth for table or commercial sale.',
          },
          {
            value: 'breeding',
            label: 'Breeding',
            description: 'Parent hens and toms managed for fertile hatching eggs.',
          },
        ],
      },
      {
        id: 'stage',
        question: 'Which stage are the turkeys in?',
        helperText: 'Poult starters require 26–28% crude protein—higher than chicken chicks.',
        type: 'choice',
        getOptions: (answers) => {
          if (answers.purpose === 'breeding') {
            return [
              {
                value: 'poult_starter',
                label: 'Poult Starter (0–8 weeks)',
                description: 'High-protein starter ration for young poults.',
              },
              {
                value: 'grower',
                label: 'Grower (8–16 weeks)',
                description: 'Strong skeletal and frame growth.',
              },
              {
                value: 'breeder',
                label: 'Breeder (24+ weeks)',
                description: 'Balanced calcium and amino acids for egg fertility.',
              },
            ];
          }
          return [
            {
              value: 'poult_starter',
              label: 'Poult Starter (0–8 weeks)',
              description: 'High-protein (26–28% CP) ration for strong early poult growth.',
            },
            {
              value: 'grower',
              label: 'Grower (8–14 weeks)',
              description: 'Rapid muscle and bone expansion.',
            },
            {
              value: 'finisher',
              label: 'Finisher (14+ weeks)',
              description: 'High-energy ration for heavy market carcass weight.',
            },
          ];
        },
      },
      {
        id: 'number_of_birds',
        question: 'How many turkeys are you feeding?',
        helperText: 'Helps estimate daily flock feed consumption.',
        type: 'number_input',
        unit: 'birds',
        min: 1,
        max: 50000,
        step: 5,
        presets: [20, 50, 100, 200, 500],
        defaultValue: '50',
      },
      {
        id: 'age_weeks',
        question: 'How old are your turkeys right now?',
        helperText: 'Enter bird age in weeks.',
        type: 'number_input',
        unit: 'weeks',
        min: 1,
        max: 150,
        step: 1,
        presets: [2, 6, 10, 16, 26],
        defaultValue: '4',
      },
      ...SHARED_END_STEPS,
    ],
  },
  {
    id: 'cow',
    name: 'Cow',
    shortLabel: 'Dairy & Beef Cattle',
    subtitle: 'Ruminant concentrate + roughage rations',
    steps: [
      {
        id: 'purpose',
        question: 'What are you raising these cattle for?',
        helperText: 'Cattle are ruminants: FeedWise builds a concentrate supplement with a roughage component.',
        type: 'choice',
        options: [
          {
            value: 'dairy',
            label: 'Dairy',
            description: 'Calves, heifers, dry cows, and milking cows.',
          },
          {
            value: 'beef',
            label: 'Beef',
            description: 'Calves, growing steers, and feedlot finishers.',
          },
        ],
      },
      {
        id: 'stage',
        question: 'Which stage fits your cattle best?',
        helperText: 'Urea is strictly blocked for calves and safely capped for adult cattle.',
        type: 'choice',
        getOptions: (answers) => {
          if (answers.purpose === 'dairy') {
            return [
              {
                value: 'calf',
                label: 'Calf (0–3 months)',
                description: 'Palatable starter without urea for young calves.',
              },
              {
                value: 'heifer_grower',
                label: 'Heifer / Grower (3–18 months)',
                description: 'Steady frame growth for replacement heifers.',
              },
              {
                value: 'pregnant_dry_cow',
                label: 'Pregnant / Dry Cow',
                description: 'High-fibre supplement to prepare safely for calving.',
              },
              {
                value: 'lactating_cow',
                label: 'Lactating Cow',
                description: 'High-energy and protein supplement for daily milk production.',
              },
            ];
          }
          return [
            {
              value: 'calf',
              label: 'Calf (0–3 months)',
              description: 'Palatable starter without urea for young beef calves.',
            },
            {
              value: 'grower',
              label: 'Grower (150–300 kg)',
              description: 'Balanced frame and lean muscle growth.',
            },
            {
              value: 'finisher',
              label: 'Finisher (300+ kg)',
              description: 'Energy-rich concentrate supplement for market finish.',
            },
          ];
        },
      },
      {
        id: 'number_of_cattle',
        question: 'How many cattle are you feeding?',
        helperText: 'Used to estimate daily herd concentrate intake.',
        type: 'number_input',
        unit: 'cattle',
        min: 1,
        max: 20000,
        step: 1,
        presets: [5, 10, 20, 50, 100],
        defaultValue: '10',
      },
      {
        id: 'avg_body_weight_kg',
        question: 'What is their average body weight?',
        helperText: 'Enter live body weight per head in kilograms (kg).',
        type: 'number_input',
        unit: 'kg',
        min: 25,
        max: 1200,
        step: 10,
        presets: [80, 200, 350, 450, 550],
        defaultValue: '350',
      },
      {
        id: 'daily_milk_yield_litres',
        question: 'What is the average daily milk yield per cow?',
        helperText: 'Litres of milk produced per cow each day helps set concentrate allowance.',
        type: 'number_input',
        unit: 'litres/day',
        min: 1,
        max: 60,
        step: 1,
        presets: [8, 12, 18, 25, 35],
        defaultValue: '15',
        condition: (answers) =>
          answers.purpose === 'dairy' && answers.stage === 'lactating_cow',
      },
      ...SHARED_END_STEPS,
    ],
  },
  {
    id: 'goat',
    name: 'Goat',
    shortLabel: 'Meat, Dairy & Breeding',
    subtitle: 'Small-ruminant concentrate + roughage plans',
    steps: [
      {
        id: 'purpose',
        question: 'What are you raising these goats for?',
        helperText: 'Goats are ruminants: FeedWise builds a concentrate supplement to feed alongside daily forage.',
        type: 'choice',
        options: [
          {
            value: 'meat',
            label: 'Meat',
            description: 'Kids, weaners, growers, and finishers raised for market weight.',
          },
          {
            value: 'dairy',
            label: 'Dairy (milk)',
            description: 'Kids, replacement does, pregnant does, and lactating dairy does.',
          },
          {
            value: 'breeding',
            label: 'Breeding',
            description: 'Kids, growing/pregnant/lactating does, and breeding bucks.',
          },
        ],
      },
      {
        id: 'stage',
        question: 'Which growth or production stage are they in?',
        helperText: 'Urea is blocked for kids and weaners; Ca:P is balanced ~2:1 for does and bucks.',
        type: 'choice',
        getOptions: (answers) => {
          if (answers.purpose === 'meat') {
            return [
              {
                value: 'kid',
                label: 'Kid (pre-weaning / creep)',
                description: 'Palatable starter concentrate without urea alongside dam milk and soft browse.',
              },
              {
                value: 'weaner',
                label: 'Weaner (post-weaning)',
                description: 'Smooth post-weaning growth concentrate without urea.',
              },
              {
                value: 'grower',
                label: 'Grower',
                description: 'Steady muscle and frame development alongside good pasture or hay.',
              },
              {
                value: 'finisher',
                label: 'Finisher',
                description: 'Higher-energy concentrate supplement for market finish.',
              },
            ];
          }
          if (answers.purpose === 'dairy') {
            return [
              {
                value: 'kid',
                label: 'Kid (pre-weaning / creep)',
                description: 'Palatable starter concentrate without urea for young dairy kids.',
              },
              {
                value: 'growing_doe',
                label: 'Doe (growing)',
                description: 'Balanced frame growth for future milking does (~2:1 Ca:P).',
              },
              {
                value: 'pregnant_doe',
                label: 'Pregnant doe',
                description: 'Supports fetal growth and udder build-up without over-conditioning.',
              },
              {
                value: 'lactating_doe',
                label: 'Lactating doe',
                description: 'Nutrient-dense concentrate for daily milk production (~2:1 Ca:P).',
              },
            ];
          }
          return [
            {
              value: 'kid',
              label: 'Kid (pre-weaning / creep)',
              description: 'Palatable starter concentrate without urea for young breeding kids.',
            },
            {
              value: 'growing_doe',
              label: 'Doe (growing)',
              description: 'Replacement doe ration for strong bone and reproductive readiness.',
            },
            {
              value: 'pregnant_doe',
              label: 'Pregnant doe',
              description: 'Late-gestation support for healthy kids and easy kidding.',
            },
            {
              value: 'lactating_doe',
              label: 'Lactating doe',
              description: 'High protein and mineral support for nursing twins or triplets.',
            },
            {
              value: 'breeding_buck',
              label: 'Breeding buck',
              description: 'Fertility and body-condition maintenance (~2:1 Ca:P for urinary health).',
            },
          ];
        },
      },
      {
        id: 'breed_type',
        question: 'Which goat breed type do you raise? (Optional)',
        helperText: 'Optional — helps tailor feeding notes, or skip if mixed/unsure.',
        type: 'choice',
        optional: true,
        options: [
          {
            value: 'west_african_dwarf',
            label: 'West African Dwarf',
            description: 'Compact forest-zone goat (WAD), hardy and prolific.',
          },
          {
            value: 'red_sokoto',
            label: 'Red Sokoto',
            description: 'Savanna meat and skin breed (Maradi).',
          },
          {
            value: 'sahel',
            label: 'Sahel',
            description: 'Tall long-legged arid-zone goat.',
          },
          {
            value: 'boer',
            label: 'Boer',
            description: 'Heavy meat-type breed with faster weight gain.',
          },
          {
            value: 'crossbred',
            label: 'Crossbred',
            description: 'Local x exotic or multi-breed cross.',
          },
          {
            value: 'other',
            label: 'Other',
            description: 'Another dairy or indigenous goat breed.',
          },
        ],
      },
      {
        id: 'feeding_system',
        question: 'What feeding system do you use?',
        helperText: 'Controls daily concentrate allowance: highest for Intensive, moderate for Semi-intensive, lowest for Free grazing.',
        type: 'choice',
        options: [
          {
            value: 'intensive',
            label: 'Intensive (confined)',
            description: 'Zero-grazing pen/house; fed cut grass/browse plus full concentrate supplement.',
          },
          {
            value: 'semi_intensive',
            label: 'Semi-intensive (grazing plus supplement)',
            description: 'Daytime grazing/browsing plus measured morning or evening concentrate.',
          },
          {
            value: 'free_grazing',
            label: 'Free grazing',
            description: 'Mostly free-range pasture and browse with light evening supplement.',
          },
        ],
      },
      {
        id: 'number_of_goats',
        question: 'How many goats are you feeding?',
        helperText: 'Used to calculate daily concentrate per herd and how long this batch lasts.',
        type: 'number_input',
        unit: 'goats',
        min: 1,
        max: 20000,
        step: 1,
        presets: [5, 15, 30, 60, 120],
        defaultValue: '15',
      },
      {
        id: 'avg_body_weight_kg',
        question: 'What is their average body weight?',
        helperText: 'Enter live weight per goat in kilograms (kg) to calculate concentrate and roughage ranges.',
        type: 'number_input',
        unit: 'kg',
        min: 2,
        max: 150,
        step: 1,
        presets: [6, 12, 22, 35, 50],
        defaultValue: '25',
      },
      {
        id: 'daily_milk_yield_litres',
        question: 'What is the average daily milk yield per lactating doe?',
        helperText: 'Litres of milk produced per doe per day adjusts dairy concentrate allowance.',
        type: 'number_input',
        unit: 'litres/day',
        min: 0.2,
        max: 10,
        step: 0.2,
        presets: [0.5, 1.0, 1.5, 2.5, 4.0],
        defaultValue: '1.5',
        condition: (answers) => answers.stage === 'lactating_doe',
      },
      ...SHARED_END_STEPS,
    ],
  },
  {
    id: 'rabbit',
    name: 'Rabbit',
    shortLabel: 'Fryers & Does',
    subtitle: 'Fibre-safe meat & breeding rations',
    steps: [
      {
        id: 'purpose',
        question: 'What are these rabbits raised for?',
        helperText: 'Every rabbit stage enforces a strict minimum crude fibre level for gut safety.',
        type: 'choice',
        options: [
          {
            value: 'meat',
            label: 'Meat',
            description: 'Weaners and growers raised for lean fryer weight.',
          },
          {
            value: 'breeding',
            label: 'Breeding',
            description: 'Replacement stock, pregnant does, lactating does, and bucks.',
          },
        ],
      },
      {
        id: 'stage',
        question: 'Which stage are the rabbits in?',
        helperText: 'Select the matching growth or breeding stage.',
        type: 'choice',
        getOptions: (answers) => {
          if (answers.purpose === 'breeding') {
            return [
              {
                value: 'kit_weaner',
                label: 'Kit / Weaner (4–8 weeks)',
                description: 'Gentle fibre-rich feed (min 14% fibre) to protect young guts.',
              },
              {
                value: 'grower',
                label: 'Grower (8–16 weeks)',
                description: 'Steady growth for future breeding replacements.',
              },
              {
                value: 'pregnant_doe',
                label: 'Pregnant Doe',
                description: 'Balanced nutrition without excess fat gain.',
              },
              {
                value: 'lactating_doe',
                label: 'Lactating Doe',
                description: 'Extra protein, energy, and calcium for nursing litters.',
              },
              {
                value: 'buck',
                label: 'Buck',
                description: 'High-fibre maintenance ration for active breeding bucks.',
              },
            ];
          }
          return [
            {
              value: 'kit_weaner',
              label: 'Kit / Weaner (4–8 weeks)',
              description: 'Minimum 14% crude fibre for safe post-weaning digestion.',
            },
            {
              value: 'grower',
              label: 'Grower (8–14 weeks)',
              description: 'Balanced fryer ration to market weight.',
            },
          ];
        },
      },
      {
        id: 'number_of_rabbits',
        question: 'How many rabbits are you feeding?',
        helperText: 'Used to estimate daily hutch feed usage.',
        type: 'number_input',
        unit: 'rabbits',
        min: 1,
        max: 50000,
        step: 5,
        presets: [10, 25, 50, 100, 200],
        defaultValue: '25',
      },
      {
        id: 'avg_body_weight_kg',
        question: 'What is their average body weight?',
        helperText: 'Enter average live weight per rabbit in kg.',
        type: 'number_input',
        unit: 'kg',
        min: 0.2,
        max: 10,
        step: 0.1,
        presets: [0.8, 1.8, 2.5, 3.5, 4.5],
        defaultValue: '2.0',
      },
      ...SHARED_END_STEPS,
    ],
  },
  {
    id: 'ducks',
    name: 'Ducks',
    shortLabel: 'Meat & Layer Ducks',
    subtitle: 'Ducklings, finishers & laying flocks',
    steps: [
      {
        id: 'purpose',
        question: 'What are you raising your ducks for?',
        helperText: 'Meat ducks finish quickly while layers need steady calcium.',
        type: 'choice',
        options: [
          {
            value: 'meat',
            label: 'Meat',
            description: 'Pekin or Muscovy ducks raised for rapid table weight.',
          },
          {
            value: 'egg',
            label: 'Egg Production',
            description: 'Laying and breeding ducks kept for eggs.',
          },
        ],
      },
      {
        id: 'stage',
        question: 'Which stage are the ducks in?',
        helperText: 'Stage options match your chosen duck production type.',
        type: 'choice',
        getOptions: (answers) => {
          if (answers.purpose === 'egg') {
            return [
              {
                value: 'layer_breeder',
                label: 'Layer / Breeder (18+ weeks)',
                description: 'High-calcium ration for daily eggs and strong shells.',
              },
            ];
          }
          return [
            {
              value: 'duckling',
              label: 'Duckling (0–2 weeks)',
              description: 'Protein-dense start for rapid early growth.',
            },
            {
              value: 'grower',
              label: 'Grower (2–5 weeks)',
              description: 'Balanced energy and protein for frame and feathering.',
            },
            {
              value: 'finisher',
              label: 'Finisher (5+ weeks)',
              description: 'Cost-effective energy ration to market weight.',
            },
          ];
        },
      },
      {
        id: 'number_of_birds',
        question: 'How many ducks are you feeding?',
        helperText: 'Helps estimate daily flock feed consumption.',
        type: 'number_input',
        unit: 'birds',
        min: 1,
        max: 50000,
        step: 5,
        presets: [25, 50, 100, 250, 500],
        defaultValue: '50',
      },
      {
        id: 'age_weeks',
        question: 'How old are your ducks right now?',
        helperText: 'Enter duck age in weeks.',
        type: 'number_input',
        unit: 'weeks',
        min: 1,
        max: 150,
        step: 1,
        presets: [1, 3, 6, 12, 24],
        defaultValue: '3',
      },
      ...SHARED_END_STEPS,
    ],
  },
  {
    id: 'catfish',
    name: 'Catfish',
    shortLabel: 'Aquaculture',
    subtitle: 'Fry, fingerlings, grow-out & broodstock',
    steps: [
      {
        id: 'purpose',
        question: 'What are you raising these catfish for?',
        helperText: 'Catfish require high protein and stage-matched pellet sizes.',
        type: 'choice',
        options: [
          {
            value: 'grow_out',
            label: 'Table-Size Grow-Out',
            description: 'Raising fry and fingerlings up to market harvest weight.',
          },
          {
            value: 'broodstock',
            label: 'Broodstock',
            description: 'Conditioning adult males and females for spawning.',
          },
        ],
      },
      {
        id: 'stage',
        question: 'Which stage are your fish in?',
        helperText: 'FeedWise will recommend the right pellet size for this stage.',
        type: 'choice',
        getOptions: (answers) => {
          if (answers.purpose === 'broodstock') {
            return [
              {
                value: 'broodstock',
                label: 'Broodstock Conditioning',
                description: 'Rich protein and lipids for quality eggs and milt (6–9 mm pellet).',
              },
            ];
          }
          return [
            {
              value: 'fry',
              label: 'Fry (0.5–2 g)',
              description: 'Micro-crumble starter at 44–46% crude protein (0.5–1.0 mm).',
            },
            {
              value: 'fingerling',
              label: 'Fingerling (2–15 g)',
              description: 'High-protein starter at 40–43% CP (1.5–2.0 mm pellet).',
            },
            {
              value: 'juvenile',
              label: 'Juvenile (15–100 g)',
              description: 'Fast frame growth at 38–41% CP (3.0–4.0 mm pellet).',
            },
            {
              value: 'grow_out',
              label: 'Grow-Out (100–1000+ g)',
              description: 'Cost-efficient 33–37% CP to market harvest (4.5–6.0+ mm pellet).',
            },
          ];
        },
      },
      {
        id: 'number_of_fish',
        question: 'How many fish are you feeding?',
        helperText: 'Used to estimate daily pond feeding weight.',
        type: 'number_input',
        unit: 'fish',
        min: 10,
        max: 500000,
        step: 100,
        presets: [500, 1000, 2500, 5000, 10000],
        defaultValue: '1000',
      },
      {
        id: 'avg_weight_g',
        question: 'What is their average fish weight?',
        helperText: 'Enter average weight per fish in grams (g).',
        type: 'number_input',
        unit: 'g',
        min: 0.5,
        max: 5000,
        step: 5,
        presets: [2, 10, 50, 250, 800],
        defaultValue: '50',
      },
      {
        id: 'culture_system',
        question: 'What pond or tank system are you using?',
        helperText: 'Tanks and RAS rely 100% on complete formulated feed.',
        type: 'choice',
        options: [
          {
            value: 'earthen_pond',
            label: 'Earthen Pond',
            description: 'Soil-lined pond with natural water productivity.',
          },
          {
            value: 'concrete_tank',
            label: 'Concrete Tank',
            description: 'Flow-through or static concrete pond.',
          },
          {
            value: 'tarpaulin_pond',
            label: 'Tarpaulin Pond',
            description: 'Collapsible or mobile tarpaulin tank.',
          },
          {
            value: 'ras',
            label: 'RAS (Recirculating System)',
            description: 'Intensive bio-filtered tank requiring clean, low-dust pellets.',
          },
        ],
      },
      ...SHARED_END_STEPS,
    ],
  },
];

export function getAnimalTemplate(animalId: string): AnimalTemplateConfig | undefined {
  return ANIMAL_TEMPLATES.find((item) => item.id === animalId);
}

export function getResolvedSteps(
  template: AnimalTemplateConfig,
  answers: Record<string, string>,
): TemplateStep[] {
  return template.steps.filter((step) => !step.condition || step.condition(answers));
}
