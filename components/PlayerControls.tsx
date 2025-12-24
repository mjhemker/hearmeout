import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

//using vector-icons from expo for the control buttons
export function PlayerControls({
    isPlaying,
    onPlay,
    onPause,
    onPrev,
    onNext,
    onReplay,
}: {
    isPlaying: boolean;
    onPlay: () => void;
    onPause: () => void;
    onPrev: () => void;
    onNext: () => void;
    onReplay: () => void;
}) {
    return (
        <View style={styles.row}>
            <IconBtn name="play-skip-back" onPress={onPrev} />
        {isPlaying ? (
            <IconBtn large name="pause-circle" onPress={onPause} />
        ) : (
            <IconBtn large name="play-circle" onPress={onPlay} />
        )}
        <IconBtn name="play-skip-forward" onPress={onNext} />
        <IconBtn name="refresh" onPress={onReplay} />
        </View>
    );
}
    
    
function IconBtn({ name, onPress, large }: { name: any; onPress: () => void; large?: boolean }) {
    return (
        <TouchableOpacity onPress={onPress} style={styles.iconBtn}>
            <Ionicons name={name} size={large ? 56 : 36} />
        </TouchableOpacity>
    );
}
    
    
const styles = StyleSheet.create({
    row: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-evenly",
        width: "100%",
        marginTop: 16,
    },
    iconBtn: {
        padding: 6,
        borderRadius: 999,
    },
});