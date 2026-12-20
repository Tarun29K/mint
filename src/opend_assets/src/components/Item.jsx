import React, { useEffect, useState } from "react";
import logo from "../../assets/logo.png";
import { Actor, HttpAgent } from "@dfinity/agent";
import { idlFactory } from "../../../declarations/nft";
import { token, idlFactory as tokenIdlFactory } from "../../../declarations/token";
import { Principal } from "@dfinity/principal";
import Button from "./Button";
import { opend } from "../../../declarations/opend";
import CURRENT_USER_ID from "..";
import PriceLabel from "./PriceLabel";

function Item(props) {

  const [name, setName] = useState();
  const [owner, setOwner] = useState();
  const [image, setImage] = useState();
  const [button, setButton] = useState();
  const [priceInput, setPriceInput] = useState();
  const [loaderHidden, setLoaderHidden] = useState(true);
  const [blur, setBlur] = useState();
  const [sellStatus, setSellStatus] = useState("");
  const [priceLabel, setPriceLabel] = useState();
  const [shouldDisplay, setDisplay] = useState(true);

  const itemID = props.id;
  const galleryRole = props.role;

  const localhost = "http://localhost:8080/";
  const agent = new HttpAgent({ host: localhost });
  //local test environment, use public key
  agent.fetchRootKey();

  let NFTActor;
  async function loadNFT () {
    NFTActor = await Actor.createActor(idlFactory, {
      agent,
      canisterId: itemID,
    });

    const name = await NFTActor.getName();
    const owner = await NFTActor.getOwner();
    
    const imageData = await NFTActor.getAsset();
    const imageContent = new Uint8Array(imageData);
    const image = URL.createObjectURL(
      new Blob([imageContent], { type: "image/png" })
    );

    setName(name);  
    setOwner(owner.toText());
    setImage(image);

    if(galleryRole == "collection") {
      const nftIsListed = await opend.isListed(itemID);
      if(nftIsListed) {
        setOwner("OpenD");
        setBlur({ filter: "blur(4px)" });
        setSellStatus(" Listed ");

      } else {
        setButton(<Button handleClick={handleSell} text={"Sell"}/>);
      }
    
    } else if(galleryRole == "discover") {
      
      const originalOwner = await opend.getOriginalOwner(itemID);  
      if(originalOwner.toText() != CURRENT_USER_ID.toText()) {
        setButton(<Button handleClick={handleBuy} text={"Buy"}/>);
      }

      const price = await opend.getListedNFTPrice(itemID);
      setPriceLabel(<PriceLabel sellPrice={price.toString()}/>);
    }
     
  }

  useEffect(() => {
    loadNFT();
  }, []);


  let price;
  function handleSell() {
    setPriceInput(
      <input
        placeholder="Price in TRON"
        type="number"
        className="price-input"
        value={price}
        onChange={(e) => (price = e.target.value)}
      />
    );

    setButton(<Button handleClick={sellItem} text={"Confirm"}/>);
  }

  async function sellItem() {
    setLoaderHidden(false);
    setBlur({ filter: "blur(4px)" });

    console.log("Set price: " + price);
    const listingResult = await opend.listItem(itemID, Number(price));
    console.log("Listing: " + listingResult);

    if(listingResult == "Success !") {
      const openDId = await opend.getOpenDCanisterID();
      const transferResult = await NFTActor.transferOwnership(openDId);
      console.log("Ownership Transfer: " + transferResult);

      if(transferResult == "Success !") {
        setLoaderHidden(true);
        setButton();
        setPriceInput();
        setOwner("OpenD");
        setSellStatus(" Listed ");
      }
    };
    
  }

  async function handleBuy() {
    setLoaderHidden(false);

    const tokenActor = await Actor.createActor(tokenIdlFactory, {
      agent,
      canisterId: Principal.fromText("tlwi3-3aaaa-aaaaa-aaapq-cai"),
    });

    const sellerId = await opend.getOriginalOwner(itemID);
    const itemPrice = await opend.getListedNFTPrice(itemID);

    const result = await tokenActor.transfer(sellerId, itemPrice);
    console.log("Transfer Result: " + result);

    if(result == "Success") {
      const purchaseResult = await opend.completePurchase(itemID, sellerId, CURRENT_USER_ID);
      console.log("Item Purchase: " + purchaseResult);
    }

    setLoaderHidden(true);
    setDisplay(false);

  }

  return (
    <div className="disGrid-item" style={{ display: shouldDisplay ? "inline" : "none" }}>
      <div className="disPaper-root disCard-root makeStyles-root-17 disPaper-elevation1 disPaper-rounded">
        <img
          className="disCardMedia-root makeStyles-image-19 disCardMedia-media disCardMedia-img"
          src={image}
          style={blur}
        />

        <div className="lds-ellipsis" hidden={loaderHidden}>
          <div></div>
          <div></div>
          <div></div>
          <div></div>
        </div>
        
        <div className="disCardContent-root">
          {priceLabel}
          <h2 className="disTypography-root makeStyles-bodyText-24 disTypography-h5 disTypography-gutterBottom">
            {name}
              <span className="purple-text">{sellStatus}</span>
          </h2>
          <p className="disTypography-root makeStyles-bodyText-24 disTypography-body2 disTypography-colorTextSecondary">
            Owner: {owner}
          </p>
          {priceInput}
          {button}
        </div>
      </div>
    </div>
  );
}

export default Item;
