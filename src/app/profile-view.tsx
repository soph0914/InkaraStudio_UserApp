// File summary: profile-view.tsx - Profile settings screen where the user manages the face reference photo and style preferences.
import CachedRemoteImage from "../components/CachedRemoteImage";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { API_URL } from "../config/apiConfig";
import { FASHION_THEME } from "../constants/fashionTheme";
import { uploadImageFile } from "../utils/imageUploader";

type AvatarTemplate = "Male" | "Female";
type ShoppingGender = "Male" | "Female" | "Unisex";

const AVATAR_TEMPLATE_OPTIONS: {
  value: AvatarTemplate;
  label: string;
}[] = [
  {
    value: "Male",
    label: "Male",
  },
  {
    value: "Female",
    label: "Female",
  },
];

const SHOPPING_GENDER_OPTIONS: {
  value: ShoppingGender;
  label: string;
}[] = [
  {
    value: "Male",
    label: "Men's",
  },
  {
    value: "Female",
    label: "Women's",
  },
  {
    value: "Unisex",
    label: "Any / Unisex",
  },
];

const STYLE_VIBES = [
  "Casual",
  "Streetwear",
  "Minimalist",
  "Formal",
  "Boho",
  "Sporty",
];

type ProfileData = {
  user_id?: number;
  full_name?: string;
  email?: string;
  height?: number | string | null;
  weight?: number | string | null;
  chest?: number | string | null;
  waist?: number | string | null;
  hip?: number | string | null;
  shoulder_width?: number | string | null;
  style_preferences?: string | null;
  gender?: AvatarTemplate | null;
  shopping_gender?: ShoppingGender | null;
  profile_image?: string | null;
  avatar_reference_image?: string | null;
  avatar_image?: string | null;
  avatar_generated?: boolean | null;
  body_shape?: string | null;
};

type MeasurementKey =
  | "height"
  | "weight"
  | "chest"
  | "waist"
  | "hip"
  | "shoulder_width";

const MEASUREMENT_LIMITS: Record<
  MeasurementKey,
  {
    label: string;
    min: number;
    max: number;
    unit: string;
  }
> = {
  height: {
    label: "Height",
    min: 120,
    max: 230,
    unit: "cm",
  },
  weight: {
    label: "Weight",
    min: 30,
    max: 250,
    unit: "kg",
  },
  chest: {
    label: "Chest",
    min: 50,
    max: 180,
    unit: "cm",
  },
  waist: {
    label: "Waist",
    min: 45,
    max: 180,
    unit: "cm",
  },
  hip: {
    label: "Hip",
    min: 55,
    max: 200,
    unit: "cm",
  },
  shoulder_width: {
    label: "Shoulder",
    min: 25,
    max: 80,
    unit: "cm",
  },
};

const toInputValue = (
  value:
    | number
    | string
    | null
    | undefined
) => {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "";
  }

  const number =
    Number(value);

  if (
    Number.isNaN(number)
  ) {
    return "";
  }

  return String(
    Math.round(number)
  );
};

const toNumberOrNull = (
  value: string
) => {
  const trimmed =
    value.trim();

  if (!trimmed) {
    return null;
  }

  const number =
    Number(trimmed);

  if (
    !Number.isFinite(number)
  ) {
    return null;
  }

  return number;
};

const BODY_SHAPES = [
  { key: "rectangle", label: "Rectangle" },
  { key: "hourglass", label: "Hourglass" },
  { key: "triangle", label: "Triangle" },
  { key: "inverted_triangle", label: "Inverted triangle" },
  { key: "oval", label: "Oval" },
];

export default function ProfileEditScreen() {
  const router = useRouter();

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [
    uploadingProfileImage,
    setUploadingProfileImage,
  ] = useState(false);

  const [
    generatingAvatar,
    setGeneratingAvatar,
  ] = useState(false);

  const [avatarProgress, setAvatarProgress] = useState(0);

  // The avatar endpoint returns only its final image, not live progress.
  // Keep the estimate below 100% until that request succeeds.
  useEffect(() => {
    if (!generatingAvatar) return;

    const startedAt = Date.now();
    setAvatarProgress(5);
    const timer = setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const estimate = 5 + Math.round(87 * (1 - Math.exp(-elapsed / 32000)));
      setAvatarProgress(Math.min(92, estimate));
    }, 900);

    return () => clearInterval(timer);
  }, [generatingAvatar]);

  const [fullName, setFullName] =
    useState("");

  const [email, setEmail] =
    useState("");

  const [
    profileImage,
    setProfileImage,
  ] =
    useState<string | null>(
      null
    );

  const [avatarReferenceImage, setAvatarReferenceImage] = useState<string | null>(null);
  const [uploadingAvatarReference, setUploadingAvatarReference] = useState(false);

  const [
    avatarImage,
    setAvatarImage,
  ] =
    useState<string | null>(
      null
    );

  const [height, setHeight] =
    useState("");

  const [weight, setWeight] =
    useState("");

  const [chest, setChest] =
    useState("");

  const [bodyShape, setBodyShape] =
    useState<string | null>(null);

  const [savingShape, setSavingShape] =
    useState(false);

  const saveBodyShape = async (key: string) => {
    if (savingShape || bodyShape === key) {
      return;
    }

    const previous = bodyShape;
    setBodyShape(key);

    try {
      setSavingShape(true);

      const token =
        await SecureStore.getItemAsync("authToken");

      if (!token) {
        router.replace("/login");
        return;
      }

      const response = await fetch(
        `${API_URL}/api/profile/body-shape`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ body_shape: key }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error || "Could not save the body shape"
        );
      }
    } catch (error) {
      setBodyShape(previous);
      Alert.alert(
        "Body shape",
        error instanceof Error
          ? error.message
          : "Could not save the body shape"
      );
    } finally {
      setSavingShape(false);
    }
  };

  const [waist, setWaist] =
    useState("");

  const [hip, setHip] =
    useState("");

  const [
    shoulderWidth,
    setShoulderWidth,
  ] = useState("");

  const [styles_, setStyles] =
    useState<string[]>([]);

  const [
    avatarTemplate,
    setAvatarTemplate,
  ] =
    useState<AvatarTemplate | null>(
      null
    );

  const [
    shoppingGender,
    setShoppingGender,
  ] =
    useState<ShoppingGender | null>(
      null
    );

  const getToken = async () =>
    SecureStore.getItemAsync(
      "authToken"
    );

  const loadProfile =
    useCallback(async () => {
      try {
        setLoading(true);

        const token =
          await getToken();

        if (!token) {
          router.replace(
            "/login"
          );
          return;
        }

        const response =
          await fetch(
            `${API_URL}/api/profile`,
            {
              headers: {
                Authorization:
                  `Bearer ${token}`,
              },
            }
          );

        const data: ProfileData =
          await response.json();

        if (!response.ok) {
          throw new Error(
            (data as any)
              ?.error ||
              (data as any)
                ?.message ||
              "Failed to load profile."
          );
        }

        setFullName(
          data.full_name || ""
        );

        setEmail(
          data.email || ""
        );

        const hasGeneratedAvatar =
          data.avatar_generated ===
          true;

        setProfileImage(data.profile_image || null);
        setAvatarReferenceImage(data.avatar_reference_image || null);

        setAvatarImage(
          hasGeneratedAvatar
            ? data.avatar_image ||
                null
            : null
        );

        setHeight(
          toInputValue(
            data.height
          )
        );

        setWeight(
          toInputValue(
            data.weight
          )
        );

        setChest(
          toInputValue(
            data.chest
          )
        );

        setBodyShape(data.body_shape ?? null);

        setWaist(
          toInputValue(
            data.waist
          )
        );

        setHip(
          toInputValue(
            data.hip
          )
        );

        setShoulderWidth(
          toInputValue(
            data.shoulder_width
          )
        );

        if (
          data.gender ===
            "Male" ||
          data.gender ===
            "Female"
        ) {
          setAvatarTemplate(
            data.gender
          );
        } else {
          setAvatarTemplate(
            null
          );
        }

        if (
          data.shopping_gender ===
            "Male" ||
          data.shopping_gender ===
            "Female" ||
          data.shopping_gender ===
            "Unisex"
        ) {
          setShoppingGender(
            data.shopping_gender
          );
        } else {
          setShoppingGender(
            null
          );
        }

        const savedStyles =
          data.style_preferences
            ? data.style_preferences
                .split(",")
                .map(
                  (style) =>
                    style.trim()
                )
                .filter(Boolean)
            : [];

        setStyles(
          savedStyles.slice(
            0,
            3
          )
        );
      } catch (error) {
        console.error(
          "Load profile error:",
          error
        );

        Alert.alert(
          "Profile",
          error instanceof Error
            ? error.message
            : "Failed to load profile."
        );
      } finally {
        setLoading(false);
      }
    }, [router]);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile])
  );

  const toggleStyle = (
    style: string
  ) => {
    setStyles((previous) => {
      if (
        previous.includes(
          style
        )
      ) {
        return previous.filter(
          (item) =>
            item !== style
        );
      }

      if (
        previous.length >= 3
      ) {
        Alert.alert(
          "Maximum 3 Styles",
          "Choose up to 3 style preferences."
        );

        return previous;
      }

      return [
        ...previous,
        style,
      ];
    });
  };

  const uploadSelectedPhoto = async (imageUri: string, role: "profile" | "avatar") => {
    const reference = role === "avatar";
    const setBusy = reference ? setUploadingAvatarReference : setUploadingProfileImage;
    try {
      setBusy(true);
      const token = await getToken();
      if (!token) throw new Error("Please log in again.");
      const data = await uploadImageFile(
        `${API_URL}/api/upload/${reference ? "avatar-reference" : "profile-photo"}`,
        imageUri,
        token,
        "image"
      );
      const url = reference ? data.avatar_reference_image : data.profile_image;
      if (!url) throw new Error("The photo uploaded but no image URL was returned.");
      if (reference) {
        setAvatarReferenceImage(url);
        setAvatarImage(null);
        Alert.alert("Avatar Reference Updated", "Your face-reference photo is saved. Regenerate your Virtual Try-On avatar.");
      } else {
        setProfileImage(url);
        Alert.alert("Profile Photo Updated", "Your account photo has been updated. Your generated avatar is unchanged.");
      }
    } catch (error) {
      Alert.alert("Upload Error", error instanceof Error ? error.message : "Could not upload photo.");
    } finally {
      setBusy(false);
    }
  };

  const choosePhoto = async (role: "profile" | "avatar", camera: boolean) => {
    const permission = camera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission Required", camera ? "Camera permission is required." : "Photo library permission is required.");
      return;
    }
    const options = {
      allowsEditing: true,
      aspect: [1, 1] as [number, number],
      quality: 0.8,
    };
    const result = camera
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync({ ...options, mediaTypes: ["images"] });
    if (!result.canceled && result.assets[0]?.uri) {
      await uploadSelectedPhoto(result.assets[0].uri, role);
    }
  };

  const openPhotoOptions = (role: "profile" | "avatar") => {
    if (uploadingProfileImage || uploadingAvatarReference || generatingAvatar) return;
    Alert.alert(
      role === "profile" ? "Change Profile Photo" : "Change Avatar Reference Photo",
      role === "profile"
        ? "This photo represents your account and will not change your generated avatar."
        : "Use a clear, front-facing portrait. Changing it will require avatar regeneration.",
      [
        { text: "Take Photo", onPress: () => void choosePhoto(role, true) },
        { text: "Choose from Library", onPress: () => void choosePhoto(role, false) },
        { text: "Cancel", style: "cancel" },
      ]
    );
  };

  const handleEditProfilePhoto = () => openPhotoOptions("profile");

  const measurementValues = () => ({
    height:
      toNumberOrNull(
        height
      ),
    weight:
      toNumberOrNull(
        weight
      ),
    chest:
      toNumberOrNull(
        chest
      ),
    waist:
      toNumberOrNull(
        waist
      ),
    hip:
      toNumberOrNull(
        hip
      ),
    shoulder_width:
      toNumberOrNull(
        shoulderWidth
      ),
  });

  const validateMeasurements =
    (
      requireComplete:
        boolean
    ) => {
      const values =
        measurementValues();

      for (
        const key of Object.keys(
          MEASUREMENT_LIMITS
        ) as MeasurementKey[]
      ) {
        const value =
          values[key];

        if (
          value === null
        ) {
          if (
            requireComplete
          ) {
            Alert.alert(
              "Measurements Required",
              `${MEASUREMENT_LIMITS[key].label} is required to generate the avatar.`
            );
            return false;
          }

          continue;
        }

        const limits =
          MEASUREMENT_LIMITS[
            key
          ];

        if (
          value <
            limits.min ||
          value >
            limits.max
        ) {
          Alert.alert(
            "Check Measurement",
            `${limits.label} should be between ${limits.min} and ${limits.max} ${limits.unit}.`
          );

          return false;
        }
      }

      return true;
    };

  const buildProfilePayload =
    () => ({
      full_name:
        fullName.trim(),
      ...measurementValues(),
      style_preferences:
        styles_.length > 0
          ? styles_.join(
              ", "
            )
          : null,
      gender:
        avatarTemplate,
      shopping_gender:
        shoppingGender,
    });

  const persistProfile =
    async () => {
      const token =
        await getToken();

      if (!token) {
        throw new Error(
          "Please log in again."
        );
      }

      const response =
        await fetch(
          `${API_URL}/api/profile`,
          {
            method: "PUT",
            headers: {
              "Content-Type":
                "application/json",
              Authorization:
                `Bearer ${token}`,
            },
            body:
              JSON.stringify(
                buildProfilePayload()
              ),
          }
        );

      const data =
        await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error ||
            data?.message ||
            "Failed to save profile."
        );
      }

      return {
        data,
        token,
      };
    };

  const handleGenerateAvatar =
    async () => {
      if (
        generatingAvatar ||
        uploadingProfileImage ||
        uploadingAvatarReference
      ) {
        return;
      }

      if (
        !avatarReferenceImage
      ) {
        Alert.alert(
          "Photo Required",
          "Add a clear front-facing avatar reference photo before generating your avatar."
        );
        return;
      }

      if (
        !fullName.trim()
      ) {
        Alert.alert(
          "Name Required",
          "Enter your name before continuing."
        );
        return;
      }

      if (
        !avatarTemplate
      ) {
        Alert.alert(
          "Avatar Template Required",
          "Choose the Male or Female body template used for avatar generation."
        );
        return;
      }

      if (
        !validateMeasurements(
          true
        )
      ) {
        return;
      }

      try {
        setGeneratingAvatar(
          true
        );

        const hadAvatar =
          Boolean(
            avatarImage
          );

        const {
          data:
            profileData,
          token,
        } =
          await persistProfile();

        const invalidated =
          profileData
            ?.avatar_invalidated ===
          true;

        if (invalidated) {
          setAvatarImage(
            null
          );
        }

        const response =
          await fetch(
            `${API_URL}/api/avatar/generate`,
            {
              method: "POST",
              headers: {
                "Content-Type":
                  "application/json",
                Authorization:
                  `Bearer ${token}`,
              },
              body:
                JSON.stringify(
                  {
                    force:
                      hadAvatar &&
                      !invalidated,
                  }
                ),
            }
          );

        const data =
          await response.json();

        if (!response.ok) {
          const missing =
            Array.isArray(
              data?.missing_fields
            )
              ? ` Missing: ${data.missing_fields.join(
                  ", "
                )}.`
              : "";

          throw new Error(
            (data?.message ||
              data?.error ||
              "Avatar generation failed.") +
              missing
          );
        }

        if (
          !data?.avatar_image
        ) {
          throw new Error(
            "Avatar generation returned no image."
          );
        }

        setAvatarImage(
          data.avatar_image
        );
        setAvatarProgress(100);

        Alert.alert(
          "Avatar Ready",
          "Your Virtual Try-On avatar has been generated."
        );
      } catch (error) {
        console.error(
          "Avatar generation error:",
          error
        );

        Alert.alert(
          "Avatar Generation",
          error instanceof Error
            ? error.message
            : "Could not generate your avatar."
        );
      } finally {
        setGeneratingAvatar(
          false
        );
      }
    };

  const handleSave =
    async () => {
      if (saving) {
        return;
      }

      if (
        !fullName.trim()
      ) {
        Alert.alert(
          "Name Required",
          "Enter your name before saving."
        );
        return;
      }

      if (
        avatarTemplate ===
          null
      ) {
        Alert.alert(
          "Avatar Template Required",
          "Choose the body template used for Virtual Try-On."
        );
        return;
      }

      if (
        !validateMeasurements(
          false
        )
      ) {
        return;
      }

      try {
        setSaving(true);

        const { data } =
          await persistProfile();

        const invalidated =
          data
            ?.avatar_invalidated ===
          true;

        if (invalidated) {
          setAvatarImage(
            null
          );
        }

        Alert.alert(
          "Profile Saved",
          invalidated
            ? "Your profile was updated. Avatar-related details changed, so regenerate your Virtual Try-On avatar before using it again."
            : "Your profile has been updated.",
          [
            {
              text: "OK",
              onPress: () =>
                router.back(),
            },
          ]
        );
      } catch (error) {
        console.error(
          "Save profile error:",
          error
        );

        Alert.alert(
          "Profile",
          error instanceof Error
            ? error.message
            : "Failed to save profile."
        );
      } finally {
        setSaving(false);
      }
    };

  if (loading) {
    return (
      <SafeAreaView
        style={
          styles.container
        }
        edges={["top"]}
      >
        <View
          style={
            styles.loadingContainer
          }
        >
          <ActivityIndicator
            size="large"
            color={FASHION_THEME.text}
          />

          <Text
            style={
              styles.loadingText
            }
          >
            Loading profile...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={
        styles.container
      }
      edges={["top"]}
    >
      <ScrollView
        showsVerticalScrollIndicator={
          false
        }
        contentContainerStyle={
          styles.scrollContent
        }
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={
            styles.headerRow
          }
        >
          <TouchableOpacity
            style={
              styles.iconButton
            }
            onPress={() =>
              router.back()
            }
          >
            <Ionicons
              name="arrow-back"
              size={20}
              color={FASHION_THEME.text}
            />
          </TouchableOpacity>

          <View
            style={
              styles.headerText
            }
          >
            <Text
              style={
                styles.title
              }
            >
              Meet Your Twin
            </Text>

            <Text
              style={
                styles.subtitle
              }
            >
              Build your full-body avatar for Virtual Try-On.
            </Text>
          </View>

          <View
            style={{
              width: 36,
            }}
          />
        </View>

        <Text
          style={
            styles.sectionHeading
          }
        >
          Meet Your Twin
        </Text>

        <Text
          style={
            styles.sectionDescription
          }
        >
          Measurements and the body template define the avatar used by Virtual Try-On.
        </Text>

        <View
          style={
            styles.settingsCard
          }
        >
          <Text style={styles.fieldLabel}>Avatar Reference Photo</Text>
          <Text style={styles.preferenceHelp}>
            Upload a separate front-facing photo for face blending. This does not change your account profile photo.
          </Text>
          <TouchableOpacity
            onPress={() => openPhotoOptions("avatar")}
            disabled={uploadingAvatarReference || generatingAvatar}
            style={{
              marginTop: 10,
              marginBottom: 16,
              minHeight: 110,
              borderWidth: 1,
              borderColor: FASHION_THEME.border,
              borderRadius: 14,
              backgroundColor: FASHION_THEME.surfaceMuted,
              alignItems: "center",
              justifyContent: "center",
              padding: 12,
            }}
          >
            {uploadingAvatarReference ? (
              <ActivityIndicator color={FASHION_THEME.primary} />
            ) : avatarReferenceImage ? (
              <CachedRemoteImage source={{ uri: avatarReferenceImage }} style={{ width: 86, height: 86, borderRadius: 12 }} />
            ) : (
              <Ionicons name="camera-outline" size={26} color={FASHION_THEME.muted} />
            )}
            <Text style={[styles.preferenceHelp, { marginTop: 6 }]}>
              {avatarReferenceImage ? "Change avatar face reference" : "Add avatar face reference"}
            </Text>
          </TouchableOpacity>
          <View
            style={
              styles.rowBetween
            }
          >
            <Text
              style={
                styles.fieldLabel
              }
            >
              Body Measurements
            </Text>

            <Text
              style={
                styles.fieldHint
              }
            >
              Required for avatar
            </Text>
          </View>

          <View
            style={
              styles.measurementGrid
            }
          >
            <MeasurementInput
              label="Height"
              value={height}
              onChangeText={
                setHeight
              }
              unit="cm"
              placeholder="178"
            />

            <MeasurementInput
              label="Weight"
              value={weight}
              onChangeText={
                setWeight
              }
              unit="kg"
              placeholder="75"
            />

            <MeasurementInput
              label="Chest"
              value={chest}
              onChangeText={
                setChest
              }
              unit="cm"
              placeholder="96"
            />

            <MeasurementInput
              label="Waist"
              value={waist}
              onChangeText={
                setWaist
              }
              unit="cm"
              placeholder="81"
            />

            <MeasurementInput
              label="Hip"
              value={hip}
              onChangeText={
                setHip
              }
              unit="cm"
              placeholder="101"
            />

            <MeasurementInput
              label="Shoulder"
              value={
                shoulderWidth
              }
              onChangeText={
                setShoulderWidth
              }
              unit="cm"
              placeholder="46"
            />
          </View>

          <View
            style={
              styles.subsectionDivider
            }
          />

          <View
            style={
              styles.rowBetween
            }
          >
            <Text
              style={
                styles.fieldLabel
              }
            >
              Avatar Body Template
            </Text>

            <Text
              style={
                styles.fieldHint
              }
            >
              Prepared templates
            </Text>
          </View>

          <Text
            style={
              styles.preferenceHelp
            }
          >
            Choose the body template family used to build your full-body avatar.
          </Text>

          <View
            style={
              styles.pillRow
            }
          >
            {AVATAR_TEMPLATE_OPTIONS.map(
              (option) => (
                <TouchableOpacity
                  key={
                    option.value
                  }
                  onPress={() =>
                    setAvatarTemplate(
                      option.value
                    )
                  }
                  style={[
                    styles.pill,
                    avatarTemplate ===
                      option.value &&
                      styles.pillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.pillText,
                      avatarTemplate ===
                        option.value &&
                        styles.pillTextActive,
                    ]}
                  >
                    {
                      option.label
                    }
                  </Text>
                </TouchableOpacity>
              )
            )}
          </View>
        </View>

        <View
          style={
            styles.settingsCard
          }
        >
          <View
            style={
              styles.rowBetween
            }
          >
            <Text
              style={
                styles.fieldLabel
              }
            >
              Body Shape
            </Text>

            <Text
              style={
                styles.fieldHint
              }
            >
              Helps a realistic avatar
            </Text>
          </View>

          <Text
            style={
              styles.preferenceHelp
            }
          >
            Pick the shape closest to you so your Meet Your Twin looks more like you.
          </Text>

          <View
            style={
              styles.pillRow
            }
          >
            {BODY_SHAPES.map((shape) => {
              const selected =
                bodyShape === shape.key;

              return (
                <TouchableOpacity
                  key={shape.key}
                  onPress={() =>
                    saveBodyShape(shape.key)
                  }
                  disabled={savingShape}
                  style={[
                    styles.pill,
                    selected &&
                      styles.pillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.pillText,
                      selected &&
                        styles.pillTextActive,
                    ]}
                  >
                    {shape.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View
          style={
            styles.avatarGenerationCard
          }
        >
          <View
            style={
              styles.avatarPreviewHeader
            }
          >
            <View>
              <Text
                style={
                  styles.fieldLabel
                }
              >
                Avatar Preview
              </Text>

              <Text
                style={
                  styles.preferenceHelp
                }
              >
                Regenerate after changing your avatar reference, measurements, or body template.
              </Text>
            </View>

            {avatarImage ? (
              <View
                style={
                  styles.readyBadge
                }
              >
                <Ionicons
                  name="checkmark-circle"
                  size={14}
                  color={FASHION_THEME.success}
                />

                <Text
                  style={
                    styles.readyBadgeText
                  }
                >
                  Ready
                </Text>
              </View>
            ) : null}
          </View>

          <View
            style={
              styles.generatedAvatarPreview
            }
          >
            {avatarImage ? (
              <CachedRemoteImage
                source={{
                  uri:
                    avatarImage,
                }}
                style={
                  styles.generatedAvatarImage
                }
                resizeMode="contain"
              />
            ) : (
              <View
                style={
                  styles.generatedAvatarEmpty
                }
              >
                <Ionicons
                  name="body-outline"
                  size={44}
                  color={FASHION_THEME.softText}
                />

                <Text
                  style={
                    styles.generatedAvatarEmptyText
                  }
                >
                  {generatingAvatar
                    ? "Generating your personalized avatar. Please wait..."
                    : "Complete the avatar details above, then generate your Virtual Try-On avatar."}
                </Text>
              </View>
            )}
          </View>

          {generatingAvatar && (
            <View style={styles.avatarProgressContainer}>
              <View style={styles.avatarProgressHeading}>
                <Text style={styles.avatarProgressTitle}>Generating avatar...</Text>
                <Text style={styles.avatarProgressPercent}>{avatarProgress}% estimated</Text>
              </View>
              <View
                style={styles.avatarProgressTrack}
                accessibilityRole="progressbar"
                accessibilityLabel="Estimated avatar generation progress"
                accessibilityValue={{ min: 0, max: 100, now: avatarProgress }}
              >
                <View
                  style={[
                    styles.avatarProgressFill,
                    { width: `${avatarProgress}%` },
                  ]}
                />
              </View>
              <Text style={styles.avatarProgressHelp}>
                {avatarProgress >= 90
                  ? "Still processing your avatar. Please keep this screen open."
                  : "Processing your reference photo and body template. Progress is an estimate."}
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={[
              styles.generateButton,
              (generatingAvatar ||
                uploadingAvatarReference) &&
                styles.disabledButton,
            ]}
            onPress={() =>
              void handleGenerateAvatar()
            }
            disabled={
              generatingAvatar ||
              uploadingAvatarReference
            }
          >
            {generatingAvatar ? (
              <ActivityIndicator
                size="small"
                color={FASHION_THEME.onPrimary}
              />
            ) : (
              <>
                <Ionicons
                  name="sparkles-outline"
                  size={17}
                  color={FASHION_THEME.onPrimary}
                />

                <Text
                  style={
                    styles.generateButtonText
                  }
                >
                  {avatarImage
                    ? "Regenerate Avatar"
                    : "Generate Avatar"}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>


        <TouchableOpacity
          style={[
            styles.saveButton,
            saving &&
              styles.disabledButton,
          ]}
          onPress={() =>
            void handleSave()
          }
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator
              color={FASHION_THEME.onPrimary}
            />
          ) : (
            <>
              <Ionicons
                name="checkmark-outline"
                size={18}
                color={FASHION_THEME.onPrimary}
              />

              <Text
                style={
                  styles.saveButtonText
                }
              >
                Save Changes
              </Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

function MeasurementInput({
  label,
  value,
  onChangeText,
  unit,
  placeholder,
}: {
  label: string;
  value: string;
  onChangeText: (
    value: string
  ) => void;
  unit: string;
  placeholder: string;
}) {
  return (
    <View
      style={
        styles.measurementInput
      }
    >
      <Text
        style={
          styles.inputLabel
        }
      >
        {label}
      </Text>

      <View
        style={
          styles.measurementField
        }
      >
        <TextInput
          value={value}
          onChangeText={
            onChangeText
          }
          placeholder={
            placeholder
          }
          keyboardType="decimal-pad"
          style={
            styles.measurementTextInput
          }
        />

        <Text
          style={
            styles.unitText
          }
        >
          {unit}
        </Text>
      </View>
    </View>
  );
}

const styles =
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: FASHION_THEME.surface,
    },

    scrollContent: {
      paddingHorizontal: 20,
      paddingBottom: 44,
    },

    headerRow: {
      flexDirection: "row",
      alignItems:
        "flex-start",
      justifyContent:
        "space-between",
      marginTop: 14,
    },

    iconButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: FASHION_THEME.surfaceMuted,
      alignItems: "center",
      justifyContent:
        "center",
    },

    headerText: {
      flex: 1,
      alignItems: "center",
      paddingHorizontal: 10,
    },

    title: {
      fontSize: 20,
      fontWeight: "800",
      color: FASHION_THEME.text,
    },

    subtitle: {
      marginTop: 3,
      maxWidth: 250,
      fontSize: 11,
      lineHeight: 15,
      color: FASHION_THEME.softText,
      textAlign: "center",
    },

    sectionHeading: {
      marginTop: 24,
      marginBottom: 8,
      fontSize: 15,
      fontWeight: "800",
      color: FASHION_THEME.text,
    },

    sectionDescription: {
      marginTop: -3,
      marginBottom: 10,
      fontSize: 11,
      lineHeight: 16,
      color: FASHION_THEME.muted,
    },

    profileCard: {
      padding: 14,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: FASHION_THEME.border,
      backgroundColor: FASHION_THEME.surface,
      flexDirection: "row",
      alignItems:
        "flex-start",
      gap: 14,
    },

    photoButton: {
      position: "relative",
    },

    avatarCircle: {
      width: 78,
      height: 78,
      borderRadius: 39,
      backgroundColor: FASHION_THEME.surfaceMuted,
      alignItems: "center",
      justifyContent:
        "center",
      overflow: "hidden",
    },

    avatarImage: {
      width: "100%",
      height: "100%",
    },

    photoLoadingOverlay: {
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor:
        FASHION_THEME.overlay,
      alignItems: "center",
      justifyContent:
        "center",
    },

    photoEditBadge: {
      position: "absolute",
      right: -2,
      bottom: -2,
      width: 27,
      height: 27,
      borderRadius: 14,
      backgroundColor: FASHION_THEME.primary,
      borderWidth: 2,
      borderColor: FASHION_THEME.surface,
      alignItems: "center",
      justifyContent:
        "center",
    },

    profileFields: {
      flex: 1,
    },

    inputLabel: {
      fontSize: 10,
      fontWeight: "700",
      color: FASHION_THEME.muted,
    },

    emailLabel: {
      marginTop: 10,
    },

    textInput: {
      marginTop: 5,
      minHeight: 41,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: FASHION_THEME.border,
      paddingHorizontal: 11,
      fontSize: 13,
      color: FASHION_THEME.text,
      backgroundColor: FASHION_THEME.surface,
    },

    readOnlyField: {
      marginTop: 5,
      minHeight: 41,
      borderRadius: 11,
      paddingHorizontal: 11,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: FASHION_THEME.background,
    },

    readOnlyText: {
      flex: 1,
      fontSize: 12,
      color: FASHION_THEME.muted,
    },

    settingsCard: {
      padding: 14,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: FASHION_THEME.border,
      backgroundColor: FASHION_THEME.surface,
    },

    rowBetween: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent:
        "space-between",
      gap: 10,
    },

    fieldLabel: {
      fontSize: 13,
      fontWeight: "800",
      color: FASHION_THEME.text,
    },

    fieldHint: {
      fontSize: 9,
      fontWeight: "700",
      color: FASHION_THEME.softText,
    },

    measurementGrid: {
      marginTop: 12,
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent:
        "space-between",
      rowGap: 12,
    },

    measurementInput: {
      width: "48%",
    },

    measurementField: {
      marginTop: 5,
      minHeight: 43,
      flexDirection: "row",
      alignItems: "center",
      borderRadius: 11,
      borderWidth: 1,
      borderColor: FASHION_THEME.border,
      backgroundColor: FASHION_THEME.surface,
      overflow: "hidden",
    },

    measurementTextInput: {
      flex: 1,
      paddingHorizontal: 11,
      fontSize: 13,
      color: FASHION_THEME.text,
    },

    unitText: {
      paddingRight: 10,
      fontSize: 10,
      fontWeight: "700",
      color: FASHION_THEME.softText,
    },

    subsectionDivider: {
      height: 1,
      backgroundColor: FASHION_THEME.surfaceMuted,
      marginVertical: 16,
    },

    preferenceHelp: {
      marginTop: 5,
      fontSize: 10,
      lineHeight: 15,
      color: FASHION_THEME.muted,
    },

    pillRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginTop: 11,
    },

    pill: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 999,
      backgroundColor: FASHION_THEME.surfaceMuted,
      borderWidth: 1,
      borderColor:
        "transparent",
    },

    pillActive: {
      backgroundColor: FASHION_THEME.primary,
      borderColor: FASHION_THEME.primary,
    },

    pillText: {
      fontSize: 11,
      fontWeight: "700",
      color: FASHION_THEME.muted,
    },

    pillTextActive: {
      color: FASHION_THEME.onPrimary,
    },

    avatarGenerationCard: {
      marginTop: 12,
      padding: 14,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: FASHION_THEME.border,
      backgroundColor: FASHION_THEME.background,
    },

    avatarPreviewHeader: {
      flexDirection: "row",
      alignItems:
        "flex-start",
      justifyContent:
        "space-between",
      gap: 10,
    },

    readyBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: FASHION_THEME.successSoft,
    },

    readyBadgeText: {
      fontSize: 9,
      fontWeight: "800",
      color: FASHION_THEME.success,
    },

    generatedAvatarPreview: {
      marginTop: 12,
      height: 300,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: FASHION_THEME.border,
      backgroundColor: FASHION_THEME.surface,
      overflow: "hidden",
    },

    generatedAvatarImage: {
      width: "100%",
      height: "100%",
    },

    generatedAvatarEmpty: {
      flex: 1,
      alignItems: "center",
      justifyContent:
        "center",
      paddingHorizontal: 24,
    },

    generatedAvatarEmptyText: {
      marginTop: 10,
      maxWidth: 250,
      fontSize: 11,
      lineHeight: 16,
      textAlign: "center",
      color: FASHION_THEME.softText,
    },

    avatarProgressContainer: {
      marginTop: 14,
      gap: 8,
    },

    avatarProgressHeading: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 8,
    },

    avatarProgressTitle: {
      fontSize: 12,
      fontWeight: "700",
      color: FASHION_THEME.text,
    },

    avatarProgressPercent: {
      fontSize: 11,
      fontWeight: "700",
      color: FASHION_THEME.muted,
    },

    avatarProgressTrack: {
      height: 9,
      borderRadius: 999,
      backgroundColor: FASHION_THEME.surfaceMuted,
      overflow: "hidden",
    },

    avatarProgressFill: {
      height: "100%",
      borderRadius: 999,
      backgroundColor: FASHION_THEME.primary,
    },

    avatarProgressHelp: {
      fontSize: 11,
      lineHeight: 16,
      color: FASHION_THEME.muted,
    },

    generateButton: {
      marginTop: 12,
      minHeight: 45,
      borderRadius: 999,
      backgroundColor: FASHION_THEME.primary,
      flexDirection: "row",
      alignItems: "center",
      justifyContent:
        "center",
      gap: 7,
    },

    generateButtonText: {
      fontSize: 12,
      fontWeight: "800",
      color: FASHION_THEME.onPrimary,
    },

    saveButton: {
      marginTop: 24,
      minHeight: 48,
      borderRadius: 999,
      backgroundColor: FASHION_THEME.primary,
      flexDirection: "row",
      alignItems: "center",
      justifyContent:
        "center",
      gap: 7,
    },

    saveButtonText: {
      fontSize: 13,
      fontWeight: "800",
      color: FASHION_THEME.onPrimary,
    },

    disabledButton: {
      opacity: 0.5,
    },

    loadingContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent:
        "center",
    },

    loadingText: {
      marginTop: 12,
      fontSize: 13,
      color: FASHION_THEME.muted,
    },
  });
